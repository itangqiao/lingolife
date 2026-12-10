import {Prisma,type PrismaClient} from '@prisma/client';
import {parseUsageWindow} from './studio-usage';
const day=86400000;
export function ageDays(start:Date,end:Date){return Math.max(0,(end.getTime()-start.getTime())/day)}
export function median(values:readonly number[]){
 if(!values.length)return null;
 const sorted=[...values].sort((a,b)=>a-b),mid=Math.floor(sorted.length/2);
 return Math.round((sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2)*10)/10;
}
export function backlogBucket(days:number){return days<7?'under7':days<30?'7to29':'30plus'}
export type CycleSample={createdAt:Date;completedAt:Date|null};
export function cycleStats(samples:readonly CycleSample[]){
 const durations=samples.flatMap(s=>s.completedAt&&s.completedAt>=s.createdAt?[ageDays(s.createdAt,s.completedAt)]:[]);
 return {sample:durations.length,medianDays:median(durations)};
}
export async function studioEfficiency(db:PrismaClient,raw?:unknown){
 const window=parseUsageWindow(raw),now=new Date(),since=window==='all'?new Date(0):new Date(now.getTime()-Number(window)*day);
 // A consistent read snapshot: every aggregate shares the same time boundary and data state.
 return db.$transaction(async tx=>{
  const states=await tx.$queryRaw<{state:string;total:number}[]>`SELECT "state",COUNT(*)::int AS "total" FROM "StudioProductionTask" GROUP BY "state" ORDER BY "state"`;
  const backlog=await tx.$queryRaw<{under7:number;sevenTo29:number;thirtyPlus:number}[]>`SELECT COUNT(*) FILTER (WHERE "createdAt"> ${new Date(now.getTime()-7*day)})::int AS "under7",COUNT(*) FILTER (WHERE "createdAt"<=${new Date(now.getTime()-7*day)} AND "createdAt"> ${new Date(now.getTime()-30*day)})::int AS "sevenTo29",COUNT(*) FILTER (WHERE "createdAt"<=${new Date(now.getTime()-30*day)})::int AS "thirtyPlus" FROM "StudioProductionTask" WHERE "state" IN ('planned','in-progress','deferred')`;
  const events=await tx.$queryRaw<{fromState:string|null;toState:string;total:number}[]>`SELECT "fromState","toState",COUNT(*)::int AS "total" FROM "StudioProductionTaskEvent" WHERE "createdAt">=${since} AND "createdAt"<=${now} GROUP BY "fromState","toState" ORDER BY "toState","fromState"`;
  // Completion events are distinct from current state. Latest recorded completion per task in the window.
  const completions=await tx.$queryRaw<{completed:number;medianDays:number|null;currentlyDone:number}[]>`WITH completed AS (SELECT "taskId",MAX("createdAt") AS "at" FROM "StudioProductionTaskEvent" WHERE "toState"='done' AND "createdAt">=${since} AND "createdAt"<=${now} GROUP BY "taskId")
   SELECT COUNT(*)::int AS "completed",(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (c."at"-t."createdAt"))/86400) FILTER (WHERE c."at">=t."createdAt"))::float8 AS "medianDays",COUNT(*) FILTER (WHERE t."state"='done')::int AS "currentlyDone" FROM completed c JOIN "StudioProductionTask" t ON t."id"=c."taskId"`;
  const cohort=await tx.$queryRaw<{adopted:number;done:number;linked:number;published:number}[]>`SELECT COUNT(*)::int AS "adopted",COUNT(*) FILTER (WHERE t."state"='done')::int AS "done",COUNT(*) FILTER (WHERE EXISTS(SELECT 1 FROM "StudioProductionStoryOutput" o WHERE o."taskId"=t."id"))::int AS "linked",COUNT(*) FILTER (WHERE EXISTS(SELECT 1 FROM "StudioProductionStoryOutput" o JOIN "StoryRevision" r ON r."id"=o."revisionId" WHERE o."taskId"=t."id" AND r."publishedAt" IS NOT NULL))::int AS "published" FROM "StudioProductionTask" t WHERE t."createdAt">=${since} AND t."createdAt"<=${now}`;
  const output=await tx.$queryRaw<{linkedVersions:number;publishedVersions:number;draftVersions:number;linkedTasks:number}[]>`SELECT COUNT(DISTINCT o."revisionId")::int AS "linkedVersions",COUNT(DISTINCT o."revisionId") FILTER (WHERE r."publishedAt" IS NOT NULL)::int AS "publishedVersions",COUNT(DISTINCT o."revisionId") FILTER (WHERE r."publishedAt" IS NULL)::int AS "draftVersions",COUNT(DISTINCT o."taskId")::int AS "linkedTasks" FROM "StudioProductionStoryOutput" o JOIN "StoryRevision" r ON r."id"=o."revisionId" WHERE o."createdAt">=${since} AND o."createdAt"<=${now}`;
  const publications=await tx.$queryRaw<{level:string;total:number}[]>`SELECT c."level",COUNT(*)::int AS "total" FROM "StoryRevision" r JOIN "StoryChapter" c ON c."id"=r."chapterId" WHERE r."publishedAt">=${since} AND r."publishedAt"<=${now} GROUP BY c."level" ORDER BY c."level"`;
  const reviews=await tx.$queryRaw<{toState:string;total:number;versions:number}[]>`SELECT "toState",COUNT(*)::int AS "total",COUNT(DISTINCT "revisionId")::int AS "versions" FROM "StudioStoryReviewEvent" WHERE "createdAt">=${since} AND "createdAt"<=${now} GROUP BY "toState" ORDER BY "toState"`;
  const reviewCycles=await tx.$queryRaw<{sample:number;medianDays:number|null}[]>`WITH approval AS (SELECT "revisionId",MIN("createdAt") AS "approvedAt" FROM "StudioStoryReviewEvent" WHERE "toState"='approved' AND "createdAt">=${since} AND "createdAt"<=${now} GROUP BY "revisionId"),
   matched AS (SELECT a."revisionId",a."approvedAt",(SELECT MAX(e."createdAt") FROM "StudioStoryReviewEvent" e WHERE e."revisionId"=a."revisionId" AND e."toState"='in-review' AND e."createdAt"<=a."approvedAt") AS "submittedAt" FROM approval a)
   SELECT COUNT(*) FILTER (WHERE "submittedAt" IS NOT NULL)::int AS "sample",(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM ("approvedAt"-"submittedAt"))/86400) FILTER (WHERE "submittedAt" IS NOT NULL))::float8 AS "medianDays" FROM matched`;
  const missing=await tx.$queryRaw<{withoutEvents:number;doneWithoutCompletion:number}[]>`SELECT COUNT(*) FILTER (WHERE NOT EXISTS(SELECT 1 FROM "StudioProductionTaskEvent" e WHERE e."taskId"=t."id"))::int AS "withoutEvents",COUNT(*) FILTER (WHERE t."state"='done' AND NOT EXISTS(SELECT 1 FROM "StudioProductionTaskEvent" e WHERE e."taskId"=t."id" AND e."toState"='done'))::int AS "doneWithoutCompletion" FROM "StudioProductionTask" t`;
  const oldest=await tx.studioProductionTask.findMany({where:{state:{in:['planned','in-progress','deferred']}},orderBy:[{createdAt:'asc'},{id:'asc'}],take:30,select:{id:true,snapshot:true,state:true,createdAt:true,updatedAt:true}});
  const work=await tx.$queryRaw<{curationBatches:number;createdSenses:number;undoneBatches:number}[]>`SELECT COUNT(*)::int AS "curationBatches",COALESCE(SUM("created"),0)::int AS "createdSenses",COUNT(*) FILTER(WHERE "undoneAt" IS NOT NULL)::int AS "undoneBatches" FROM "SenseCurationBatch" WHERE "createdAt">=${since} AND "createdAt"<=${now}`;
  const repairs=await tx.studioRepairBatch.count({where:{createdAt:{gte:since,lte:now}}});
  const round=(n:number|null|undefined)=>n==null?null:Math.round(n*10)/10;
  return {generatedAt:now.toISOString(),since:since.toISOString(),window,states,backlog:backlog[0],events,completion:{...completions[0],medianDays:round(completions[0]?.medianDays)},cohort:cohort[0],output:output[0],publications,reviews,reviewCycle:{...reviewCycles[0],medianDays:round(reviewCycles[0]?.medianDays)},missing:missing[0],oldest:oldest.map(t=>({...t,ageDays:Math.floor(ageDays(t.createdAt,now))})),work:{...work[0],repairBatches:repairs},notice:'任务积压为当前快照；周期为窗口内有真实完成/审核事件的样本中位数，包含等待及暂缓时间。认领队列按认领时间取样、状态按查询时点；已关联版本包含可能早于认领的旧成果，发布比例仅为关联产出状态。旧任务缺失的事件不回填，不推断完成时间。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

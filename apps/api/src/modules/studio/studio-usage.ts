import {BadRequestException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {trainingRows} from './studio-training';
import {readingPassages} from '../reading/materials/reading-lab-content';
export const usageWindows=['7','30','90','all'] as const;
export type UsageWindow=typeof usageWindows[number];
export type UsageDomain='stories'|'reading'|'senses'|'collocations'|'phonetics'|'flow'|'grammar'|'shadowing';
export type UsageTarget={type:'story'|'word'|'training'|'reading';id:string;extra?:string};
type Aggregate={id:string;attempts:number;graded:number;wrong:number;lastAt:Date|null};
export type UsageRow={id:string;title:string;level:string|null;attempts:number;graded:number;wrong:number;lastAt:Date|null;target:UsageTarget;current:boolean;identity:string};
type Group={domain:UsageDomain;label:string;scope:string;status:'ok'|'unavailable';total:number|null;touched:number|null;attempts:number|null;graded:number|null;wrong:number|null;rows:UsageRow[];limited:boolean};
const limit=100;
export function parseUsageWindow(raw:unknown):UsageWindow{
 if(raw===undefined)return '30';
 if(typeof raw!=='string'||!usageWindows.includes(raw as UsageWindow))throw new BadRequestException('请选择 7、30、90 天或全部记录');
 return raw as UsageWindow;
}
export function repeatError(row:Pick<UsageRow,'graded'|'wrong'>){return row.graded>=3&&row.wrong>=2&&row.wrong/row.graded>=0.4}
export function rankUsage<T extends UsageRow>(rows:readonly T[]){
 return [...rows].sort((a,b)=>Number(repeatError(b))-Number(repeatError(a))||b.wrong-a.wrong||b.attempts-a.attempts||a.title.localeCompare(b.title)||a.id.localeCompare(b.id));
}
function aggregateGroup(domain:UsageDomain,label:string,scope:string,rows:UsageRow[],limited=false):Group{
 const sum=(key:'attempts'|'graded'|'wrong')=>rows.reduce((n,r)=>n+r[key],0);
 return {domain,label,scope,status:'ok',total:limited?null:rows.length,touched:limited?null:rows.filter(r=>r.attempts>0).length,attempts:limited?null:sum('attempts'),graded:limited?null:sum('graded'),wrong:limited?null:sum('wrong'),rows:rankUsage(rows).slice(0,limit),limited:limited||rows.length>limit};
}
const zero=(id:string):Aggregate=>({id,attempts:0,graded:0,wrong:0,lastAt:null});
// Catalog joins preserve unattempted resources and exclude orphaned historical IDs from current-catalog rates.
export function mergeUsageCatalog(catalog:readonly {id:string;title:string;level:string|null;target:UsageTarget;identity:string}[],aggregates:readonly Aggregate[]):UsageRow[]{
 const byId=new Map(aggregates.map(a=>[a.id,a])),seen=new Set<string>();
 return catalog.flatMap(c=>{if(seen.has(c.id))return [];seen.add(c.id);return [{...c,...(byId.get(c.id)??zero(c.id)),current:true}]});
}
export function usageCandidates(groups:readonly Group[]){
 return rankUsage(groups.flatMap(g=>g.status==='ok'?g.rows.filter(r=>r.current&&repeatError(r)).map(r=>({...r,domain:g.domain})):[])).slice(0,20);
}
export async function studioUsage(db:PrismaClient,raw?:unknown){
 const window=parseUsageWindow(raw),since=window==='all'?new Date(0):new Date(Date.now()-Number(window)*86400000);
 type Job={domain:UsageDomain;label:string;scope:string;load:()=>Promise<{rows:UsageRow[];limited?:boolean}>};
 type Detail=Aggregate&{title:string;level:string|null;resourceId:string;extra:string|null};
 const jobs:Job[]=[
 {domain:'stories',label:'当前发布故事',scope:'当前发布版本的完成记录；单章节唯一完成记录，旧版本与无版本历史不归入当前版本。错误仅为故事理解题结果。',load:async()=>{
  const rows=await db.$queryRaw<Detail[]>`WITH current AS (SELECT DISTINCT ON (r."chapterId") r."id",r."chapterId",r."title",r."version",c."level" FROM "StoryRevision" r JOIN "StoryChapter" c ON c."id"=r."chapterId" WHERE r."publishedAt" IS NOT NULL ORDER BY r."chapterId",r."version" DESC)
   SELECT r."id",r."title" || ' · V' || r."version" AS "title",r."level",r."chapterId" AS "resourceId",r."id" AS "extra",COUNT(c."id")::int AS "attempts",COUNT(c."id")::int AS "graded",COUNT(c."id") FILTER (WHERE NOT c."correct")::int AS "wrong",MAX(c."createdAt") AS "lastAt"
   FROM current r LEFT JOIN "StoryChapterCompletion" c ON c."revisionId"=r."id" AND c."createdAt">=${since} GROUP BY r."id",r."title",r."version",r."level",r."chapterId"`;
  return {rows:rows.map(r=>({...r,current:true,identity:'精确发布版本',target:{type:'story',id:r.resourceId,extra:r.id}}))};
 }},
 {domain:'reading',label:'分级阅读',scope:'当前固定阅读目录 ID；以已完成会话计数，正确题数为历史答题快照，未比对正文摘要；按篇统计使用，按题统计错误。',load:async()=>{
  const rows=await db.$queryRaw<Aggregate[]>`SELECT "passageId" AS "id",COUNT(*)::int AS "attempts",COALESCE(SUM(CASE WHEN "correct" IS NOT NULL AND "total">=0 AND "correct" BETWEEN 0 AND "total" THEN "total" ELSE 0 END),0)::int AS "graded",COALESCE(SUM(CASE WHEN "correct" IS NOT NULL AND "total">=0 AND "correct" BETWEEN 0 AND "total" THEN "total"-"correct" ELSE 0 END),0)::int AS "wrong",MAX("finishedAt") AS "lastAt" FROM "ReadingLabSession" WHERE "finishedAt">=${since} GROUP BY "passageId"`;
  return {rows:mergeUsageCatalog(readingPassages.map(p=>({id:p.id,title:p.title,level:p.level,identity:'同篇章 ID 的历史答题快照',target:{type:'reading',id:p.id}})),rows)};
 }},
 {domain:'senses',label:'个人义项答题',scope:'活跃个人义项；仅统计已回答且有明确判分、词性和释义与当前义项一致的题目。最多返回 101 个有记录义项；全量利用率未知。',load:async()=>{
  const rows=await db.$queryRaw<Detail[]>`SELECT s."id",w."text" || ' · ' || s."meaning" AS "title",NULL::text AS "level",w."id" AS "resourceId",w."text" AS "extra",COUNT(*)::int AS "attempts",COUNT(*)::int AS "graded",COUNT(*) FILTER (WHERE q."correct"=false)::int AS "wrong",MAX(q."answeredAt") AS "lastAt" FROM "WordSenseQuiz" q JOIN "WordSense" s ON s."id"=q."senseId" JOIN "Word" w ON w."id"=s."wordId" WHERE s."archivedAt" IS NULL AND q."answeredAt">=${since} AND q."correct" IS NOT NULL AND q."part"=s."part" AND q."meaning"=s."meaning" GROUP BY s."id",w."text",w."id",s."meaning" ORDER BY "wrong" DESC,"attempts" DESC,s."id" LIMIT 101`;
  return {rows:rows.map(r=>({...r,current:true,identity:'当前词性、释义一致；例句为历史快照',target:{type:'word',id:r.resourceId,extra:r.extra??undefined}})),limited:true};
 }},
 {domain:'collocations',label:'搭配答题',scope:'未归档搭配及义项，要求题目快照版本和两个指纹均匹配当前记录；仅明确判分。最多返回 101 个有记录搭配；全量利用率未知。',load:async()=>{
  const rows=await db.$queryRaw<Detail[]>`SELECT c."id",c."phrase" || ' · ' || c."meaning" AS "title",NULL::text AS "level",w."id" AS "resourceId",w."text" AS "extra",COUNT(*)::int AS "attempts",COUNT(*)::int AS "graded",COUNT(*) FILTER (WHERE q."correct"=false)::int AS "wrong",MAX(q."answeredAt") AS "lastAt" FROM "WordSenseCollocationQuiz" q JOIN "WordSenseCollocation" c ON c."id"=q."collocationId" JOIN "WordSense" s ON s."id"=c."senseId" JOIN "Word" w ON w."id"=s."wordId" WHERE c."archivedAt" IS NULL AND s."archivedAt" IS NULL AND c."senseFingerprint"=s."fingerprint" AND q."answeredAt">=${since} AND q."correct" IS NOT NULL AND q."collocationVersion"=c."version" AND q."collocationFingerprint"=c."fingerprint" AND q."senseFingerprint"=s."fingerprint" GROUP BY c."id",c."phrase",c."meaning",w."id",w."text" ORDER BY "wrong" DESC,"attempts" DESC,c."id" LIMIT 101`;
  return {rows:rows.map(r=>({...r,current:true,identity:'搭配版本及义项指纹一致',target:{type:'word',id:r.resourceId,extra:r.extra??undefined}})),limited:true};
 }},
 ...([{domain:'phonetics',label:'语音基础',table:'PhoneticsAttempt',field:'questionId'},{domain:'flow',label:'自然语流',table:'ConnectedSpeechAttempt',field:'questionId'},{domain:'grammar',label:'语法训练',table:'GrammarPathAttempt',field:'questionId'},{domain:'shadowing',label:'跟读训练',table:'ShadowingAttempt',field:'lessonId'}] as const).map(spec=>({domain:spec.domain,label:spec.label,scope:spec.domain==='shadowing'?'固定目录课次 ID；跟读次数，主观评级不计入客观错误。':'固定题目 ID 的历史答案快照；题干版本可能变化，错误线索需要复核。',load:async()=>{
  // Identifiers originate only from the closed internal registry above, never user input.
  const table=Prisma.raw('"'+spec.table+'"'),field=Prisma.raw('"'+spec.field+'"');
  const grades=spec.domain==='shadowing'?Prisma.sql`0::int AS "graded",0::int AS "wrong"`:Prisma.sql`COUNT(*)::int AS "graded",COUNT(*) FILTER (WHERE NOT "correct")::int AS "wrong"`;
  const aggregates=await db.$queryRaw<Aggregate[]>(Prisma.sql`SELECT ${field} AS "id",COUNT(*)::int AS "attempts",${grades},MAX("createdAt") AS "lastAt" FROM ${table} WHERE "createdAt">=${since} GROUP BY ${field}`);
  return {rows:mergeUsageCatalog(trainingRows().filter(r=>r.module===spec.domain).map(r=>({id:r.id,title:r.title,level:r.level,identity:'当前目录 ID；历史练习快照',target:{type:'training',id:r.id,extra:spec.domain}})),aggregates)};
 }}))
 ];
 const results=await Promise.allSettled(jobs.map(j=>j.load()));
 const groups:Group[]=jobs.map((job,i)=>{const r=results[i];return r.status==='fulfilled'?aggregateGroup(job.domain,job.label,job.scope,r.value.rows,r.value.limited):{domain:job.domain,label:job.label,scope:job.scope,status:'unavailable',total:null,touched:null,attempts:null,graded:null,wrong:null,rows:[],limited:true}});
 const [history,production]=await Promise.allSettled([
  db.$queryRaw<{historical:number;unbound:number}[]>`WITH current AS (SELECT DISTINCT ON ("chapterId") "id" FROM "StoryRevision" WHERE "publishedAt" IS NOT NULL ORDER BY "chapterId","version" DESC) SELECT COUNT(*) FILTER (WHERE c."revisionId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM current r WHERE r."id"=c."revisionId"))::int AS "historical",COUNT(*) FILTER (WHERE c."revisionId" IS NULL)::int AS "unbound" FROM "StoryChapterCompletion" c WHERE c."createdAt">=${since}`,
  db.$queryRaw<{state:string;total:number}[]>`SELECT "state",COUNT(*)::int AS "total" FROM "StudioProductionTask" GROUP BY "state"`
 ]);
 return {generatedAt:new Date().toISOString(),window,since:since.toISOString(),groups,history:history.status==='fulfilled'?history.value[0]??{historical:0,unbound:0}:null,production:production.status==='fulfilled'?production.value:null,notice:'使用次数与错误率是个人学习记录中的观察信号，不直接衡量学习收益。至少 3 次客观判分、2 次错误且错误率≥40% 才提出复核；阅读按题判分，其他按作答记录，不能跨单位直接比较。无记录表示选定时间内未观察到使用；不建议自动删除。'};
}

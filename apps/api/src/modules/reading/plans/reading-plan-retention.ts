import {BadRequestException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseRetentionCohort,retentionWindows,summarizeRetention,retentionFailures,reinforcementSummary,retestGapMs,mergeRetentionFailures,type RetentionHit,type Retest,type RetentionMember,type RetentionFailure,jointReviewCandidates,dailyJointReviewBudget} from './reading-plan-retention-rules';
import {dayWindow} from '../../breadth/breadth-learning';
import {observationWindowsSql,utcTimestamp} from '../../breadth/breadth-retention-observation';
import {jointReviewPolicy,type ReviewDay} from '../../progress/joint-review-budget';
import {jointReviewPace,type PaceEvidence} from '../../progress/joint-review-pace';
export async function readReadingPlanRetention(db:PrismaClient,id:string,now=new Date()){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new BadRequestException('无效阅读计划标识');
 return db.$transaction(async tx=>{
  const plan=await tx.readingQueuePlan.findUnique({where:{id},select:{archivedAt:true,archivedEvidence:true}});
  if(!plan)throw new NotFoundException('阅读计划不存在');
  if(!plan.archivedAt)return {available:false as const,reason:'active' as const};
  const evidence=plan.archivedEvidence as {vocabulary?:{promoted?:unknown;cohort?:unknown}}|null;
  const cohort=parseRetentionCohort(evidence?.vocabulary?.cohort,evidence?.vocabulary?.promoted,plan.archivedAt);
  if(!cohort)return {available:false as const,reason:'legacy' as const};
  const hits=await readRetentionHits(tx,cohort,now);
  const failures=retentionFailures(cohort,hits,now);
  const {summary}=await readReinforcement(tx,cohort,failures,now);
  return {available:true as const,...summarizeRetention(cohort,hits,now),reinforcement:summary};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}
async function readRetentionHits(tx:Prisma.TransactionClient,cohort:readonly RetentionMember[],now:Date){
  const windows=retentionWindows(cohort,now);
  const hits=windows.length?await tx.$queryRaw<RetentionHit[]>(Prisma.sql`
   SELECT v."wordId",v.days,hit."createdAt" AS at,hit.correct
   FROM (VALUES ${Prisma.join(windows.map(w=>Prisma.sql`(${w.wordId}::text,${w.days}::int,${utcTimestamp(w.start)},${utcTimestamp(w.end)})`))}) AS v("wordId",days,"startAt","endAt")
   JOIN LATERAL (
    SELECT a."createdAt",a.correct FROM "PracticeAttempt" a
    WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">=v."startAt" AND a."createdAt"<v."endAt" AND a."createdAt"<=${utcTimestamp(now)}
    ORDER BY a."createdAt" ASC,a.id ASC LIMIT 1
   ) hit ON true
  `):[];
 return hits;
}
async function readReinforcement(tx:Prisma.TransactionClient,cohort:readonly RetentionMember[],failures:readonly RetentionFailure[],now:Date){
  const due=failures.map(f=>({wordId:f.wordId,after:new Date(f.lastMiss.getTime()+retestGapMs)})).filter(f=>f.after<=now);
  const [retests,words,lastReviews]=await Promise.all([
   due.length?tx.$queryRaw<Retest[]>(Prisma.sql`
    SELECT v."wordId",first."createdAt" AS at,first.correct
    FROM (VALUES ${Prisma.join(due.map(f=>Prisma.sql`(${f.wordId}::text,${utcTimestamp(f.after)})`))}) AS v("wordId","afterAt")
    JOIN LATERAL (
     SELECT a."createdAt" FROM "PracticeAttempt" a
     WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">=v."afterAt" AND a."createdAt"<=${utcTimestamp(now)}
     ORDER BY a."createdAt" DESC,a.id DESC LIMIT 1
    ) latest ON true
    JOIN LATERAL (
     SELECT a."createdAt",a.correct FROM "PracticeAttempt" a
     WHERE a."wordId"=v."wordId" AND a.kind='review'
      AND a."createdAt">=GREATEST(v."afterAt",date_trunc('day',latest."createdAt"+interval '8 hours')-interval '8 hours')
      AND a."createdAt"<=latest."createdAt"
     ORDER BY a."createdAt" ASC,a.id ASC LIMIT 1
    ) first ON true
   `):[],
   failures.length?tx.word.findMany({where:{id:{in:failures.map(f=>f.wordId)}},select:{id:true,text:true,meaning:true,mastery:true}}):[],
   failures.length?tx.$queryRaw<{wordId:string;at:Date}[]>(Prisma.sql`
    SELECT v."wordId",latest."createdAt" AS at
    FROM (VALUES ${Prisma.join(failures.map(f=>Prisma.sql`(${f.wordId}::text,${utcTimestamp(f.lastMiss)})`))}) AS v("wordId","lastMiss")
    JOIN LATERAL (
     SELECT a."createdAt" FROM "PracticeAttempt" a WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">v."lastMiss" AND a."createdAt"<=${utcTimestamp(now)}
     ORDER BY a."createdAt" DESC,a.id DESC LIMIT 1
    ) latest ON true
   `):[]
  ]);
 const {pendingIds,eligibleIds,...summary}=reinforcementSummary(cohort,failures,retests,words,now,lastReviews);
 const known=new Set(words.filter(w=>w.mastery!=='NEW').map(w=>w.id));
 return {summary,pendingIds,knownEligible:eligibleIds.filter(id=>known.has(id))};
}
export const globalReinforcementPlanLimit=10;
export async function readGlobalReadingReinforcement(db:PrismaClient,now=new Date(),resumeIds?:readonly string[]){
 return db.$transaction(async tx=>{
  const where={archivedAt:{not:null,lte:now}};
  const [total,plans]=await Promise.all([
   tx.readingQueuePlan.count({where}),
   tx.readingQueuePlan.findMany({where,orderBy:[{archivedAt:'desc'},{id:'asc'}],take:globalReinforcementPlanLimit,select:{archivedAt:true,archivedEvidence:true}})
  ]);
  const members=new Map<string,RetentionMember>(),groups:RetentionFailure[][]=[];
  let supported=0;
  // Each plan keeps its own observation windows; merge only verified failure
  // events, never recompute a different window from a deduplicated cohort.
  for(const plan of plans){
   const evidence=plan.archivedEvidence as {vocabulary?:{promoted?:unknown;cohort?:unknown}}|null;
   const cohort=plan.archivedAt?parseRetentionCohort(evidence?.vocabulary?.cohort,evidence?.vocabulary?.promoted,plan.archivedAt):null;
   if(!cohort)continue;
   supported++;
   for(const w of cohort)if(!members.has(w.id))members.set(w.id,w);
   const hits=await readRetentionHits(tx,cohort,now);
   groups.push(retentionFailures(cohort,hits,now));
  }
  const failures=mergeRetentionFailures(groups);
  const {summary,pendingIds,knownEligible}=await readReinforcement(tx,[...members.values()],failures,now);
  // Joint practice uses known words only, keeping the NEW-word sprint separate.
  // All pending risk words, including cooling words, are excluded from ordinary review.
  const excluded=pendingIds.length?Prisma.sql`AND w.id NOT IN (${Prisma.join(pendingIds)})`:Prisma.empty;
  const {date,start}=dayWindow(now);
  const targetScope=resumeIds===undefined?Prisma.empty:resumeIds.length?Prisma.sql`AND w.id IN (${Prisma.join(resumeIds)})`:Prisma.sql`AND false`;
  const [ordinary,reviewed,history,paceRows]=await Promise.all([tx.$queryRaw<{id:string;observationDays:number|null;observationEnd:Date|null}[]>(Prisma.sql`
   ${observationWindowsSql(now)}, gaps AS (
    SELECT DISTINCT ON (v."wordId") v."wordId",v.days,v."endAt" FROM windows v
    WHERE v."startAt"<=${utcTimestamp(now)} AND v."endAt">${utcTimestamp(now)}
     AND NOT EXISTS (SELECT 1 FROM "PracticeAttempt" a WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">=v."startAt" AND a."createdAt"<=${utcTimestamp(now)})
    ORDER BY v."wordId",v."endAt",v.days
   )
   SELECT w.id,g.days AS "observationDays",g."endAt" AS "observationEnd" FROM "Word" w LEFT JOIN "ReviewSchedule" s ON s."wordId"=w.id LEFT JOIN gaps g ON g."wordId"=w.id
   WHERE w.mastery <> 'NEW' AND w.meaning ~ '[^[:space:]]'
    AND (s."dueAt" IS NULL OR s."dueAt"<=${utcTimestamp(now)}) ${excluded} ${targetScope}
    AND NOT EXISTS (SELECT 1 FROM "PracticeAttempt" a WHERE a."wordId"=w.id AND a.kind='review' AND a."createdAt">=${utcTimestamp(start)} AND a."createdAt"<=${utcTimestamp(now)})
   ORDER BY g."endAt" ASC NULLS LAST,s."dueAt" ASC NULLS LAST,w.id ASC LIMIT 10
  `),tx.$queryRaw<{count:number}[]>(Prisma.sql`
   SELECT COUNT(DISTINCT "wordId")::int AS count FROM "PracticeAttempt"
   WHERE kind='review' AND "createdAt">=${utcTimestamp(start)} AND "createdAt"<=${utcTimestamp(now)}
  `),tx.$queryRaw<ReviewDay[]>(Prisma.sql`
   SELECT COUNT(*)::int AS tested,COUNT(*) FILTER (WHERE correct)::int AS correct
   FROM (
    SELECT DISTINCT ON (date_trunc('day',"createdAt"+interval '8 hours'),"wordId")
      date_trunc('day',"createdAt"+interval '8 hours') AS day,correct
    FROM "PracticeAttempt" WHERE kind='review' AND "createdAt">=${utcTimestamp(new Date(start.getTime()-7*86400000))} AND "createdAt"<${utcTimestamp(start)}
    ORDER BY date_trunc('day',"createdAt"+interval '8 hours'),"wordId","createdAt",id
   ) first_reviews GROUP BY day ORDER BY day
  `),tx.$queryRaw<PaceEvidence[]>(Prisma.sql`
   SELECT COUNT(*)::int AS samples,COALESCE(SUM("activeMillis"),0)::double precision AS milliseconds,
    COUNT(*) FILTER (WHERE correct)::int AS correct,
    percentile_disc(0.75) WITHIN GROUP (ORDER BY "activeMillis") AS p75
   FROM (SELECT DISTINCT ON ("wordId") "activeMillis",correct FROM "PracticeAttempt"
    WHERE kind='review' AND "activeMillis" IS NOT NULL AND "createdAt">=${utcTimestamp(new Date(now.getTime()-7*86400000))} AND "createdAt"<=${utcTimestamp(now)}
    ORDER BY "wordId","createdAt" DESC,id ASC) latest_timed
  `)]);
  const policy=jointReviewPolicy(history);
  const reviewBudget={date,...dailyJointReviewBudget(reviewed[0]?.count??0,policy.goal),policy};
  return {asOf:now.toISOString(),scope:{total,scanned:plans.length,supported,legacy:plans.length-supported,limit:globalReinforcementPlanLimit,cohort:members.size},reinforcement:summary,reviewBudget,reviewPace:jointReviewPace(paceRows[0]??{samples:0,milliseconds:0,correct:0,p75:null}),observationCandidates:ordinary.flatMap(w=>w.observationDays!==null&&w.observationEnd?[{id:w.id,days:w.observationDays,end:w.observationEnd.toISOString()}]:[]),jointReview:jointReviewCandidates(resumeIds===undefined?knownEligible:knownEligible.filter(id=>resumeIds.includes(id)),ordinary.map(w=>w.id))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

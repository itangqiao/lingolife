import {BadRequestException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseRetentionCohort,retentionWindows,summarizeRetention,retentionFailures,reinforcementSummary,retestGapMs,type RetentionHit,type Retest} from './reading-plan-retention-rules';
export async function readReadingPlanRetention(db:PrismaClient,id:string,now=new Date()){
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw new BadRequestException('无效阅读计划标识');
 return db.$transaction(async tx=>{
  const plan=await tx.readingQueuePlan.findUnique({where:{id},select:{archivedAt:true,archivedEvidence:true}});
  if(!plan)throw new NotFoundException('阅读计划不存在');
  if(!plan.archivedAt)return {available:false as const,reason:'active' as const};
  const evidence=plan.archivedEvidence as {vocabulary?:{promoted?:unknown;cohort?:unknown}}|null;
  const cohort=parseRetentionCohort(evidence?.vocabulary?.cohort,evidence?.vocabulary?.promoted,plan.archivedAt);
  if(!cohort)return {available:false as const,reason:'legacy' as const};
  const windows=retentionWindows(cohort,now);
  const hits=windows.length?await tx.$queryRaw<RetentionHit[]>(Prisma.sql`
   SELECT v."wordId",v.days,hit."createdAt" AS at,hit.correct
   FROM (VALUES ${Prisma.join(windows.map(w=>Prisma.sql`(${w.wordId}::text,${w.days}::int,${w.start}::timestamp,${w.end}::timestamp)`))}) AS v("wordId",days,"startAt","endAt")
   JOIN LATERAL (
    SELECT a."createdAt",a.correct FROM "PracticeAttempt" a
    WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">=v."startAt" AND a."createdAt"<v."endAt" AND a."createdAt"<=${now}::timestamp
    ORDER BY a."createdAt" ASC,a.id ASC LIMIT 1
   ) hit ON true
  `):[];
  const failures=retentionFailures(cohort,hits,now);
  const due=failures.map(f=>({wordId:f.wordId,after:new Date(f.lastMiss.getTime()+retestGapMs)})).filter(f=>f.after<=now);
  const [retests,words,lastReviews]=await Promise.all([
   due.length?tx.$queryRaw<Retest[]>(Prisma.sql`
    SELECT v."wordId",first."createdAt" AS at,first.correct
    FROM (VALUES ${Prisma.join(due.map(f=>Prisma.sql`(${f.wordId}::text,${f.after}::timestamp)`))}) AS v("wordId","afterAt")
    JOIN LATERAL (
     SELECT a."createdAt" FROM "PracticeAttempt" a
     WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">=v."afterAt" AND a."createdAt"<=${now}::timestamp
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
   failures.length?tx.word.findMany({where:{id:{in:failures.map(f=>f.wordId)}},select:{id:true,text:true,meaning:true}}):[],
   failures.length?tx.$queryRaw<{wordId:string;at:Date}[]>(Prisma.sql`
    SELECT v."wordId",latest."createdAt" AS at
    FROM (VALUES ${Prisma.join(failures.map(f=>Prisma.sql`(${f.wordId}::text,${f.lastMiss}::timestamp)`))}) AS v("wordId","lastMiss")
    JOIN LATERAL (
     SELECT a."createdAt" FROM "PracticeAttempt" a WHERE a."wordId"=v."wordId" AND a.kind='review' AND a."createdAt">v."lastMiss" AND a."createdAt"<=${now}::timestamp
     ORDER BY a."createdAt" DESC,a.id DESC LIMIT 1
    ) latest ON true
   `):[]
  ]);
  return {available:true as const,...summarizeRetention(cohort,hits,now),reinforcement:reinforcementSummary(cohort,failures,retests,words,now,lastReviews)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

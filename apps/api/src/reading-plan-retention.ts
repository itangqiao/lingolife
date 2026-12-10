import {BadRequestException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {parseRetentionCohort,retentionWindows,summarizeRetention,type RetentionHit} from './reading-plan-retention-rules';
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
  return {available:true as const,...summarizeRetention(cohort,hits,now)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

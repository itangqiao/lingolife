import {Prisma,type PrismaClient} from '@prisma/client';
import {retentionDays,retentionWindowDays} from './reading-plan-retention-rules';
import {retentionRates,type RetentionCounts} from './breadth-retention-rates';
export const observationLookbackDays=90;
export function observationWindowsSql(now:Date){
 const from=new Date(now.getTime()-observationLookbackDays*86400000);
 return Prisma.sql`WITH cohort AS (
  SELECT "wordId",MAX("createdAt") AS promoted FROM "WordBreadthDecision"
  WHERE action='known' AND "before"='NEW' AND "after"='PASSIVE' AND "createdAt">=${from}::timestamp AND "createdAt"<=${now}::timestamp GROUP BY "wordId"
 ), bands(days) AS (VALUES ${Prisma.join(retentionDays.map(d=>Prisma.sql`(${d}::int)`))}), windows AS (
  SELECT c."wordId",b.days,c.promoted+b.days*interval '1 day' AS "startAt",c.promoted+(b.days+${retentionWindowDays}::int)*interval '1 day' AS "endAt"
  FROM cohort c CROSS JOIN bands b
 )`;
}
export async function readBreadthRetention(db:PrismaClient,now=new Date()){
 const from=new Date(now.getTime()-observationLookbackDays*86400000);
 // Select the latest promotion episode per word, independently of reading plans.
 // Count only the first actual review within each elapsed-time window.
 const rows=await db.$queryRaw<RetentionCounts[]>(Prisma.sql`
  ${observationWindowsSql(now)}
  SELECT b.days,COUNT(w."wordId")::int AS cohort,
   COUNT(w."wordId") FILTER (WHERE w."startAt"<=${now}::timestamp)::int AS eligible,
   COUNT(hit.correct)::int AS tested,
   COUNT(hit.correct) FILTER (WHERE hit.correct)::int AS correct,
   COUNT(w."wordId") FILTER (WHERE w."startAt"<=${now}::timestamp AND w."endAt">${now}::timestamp AND hit.correct IS NULL)::int AS awaiting,
   COUNT(w."wordId") FILTER (WHERE w."endAt"<=${now}::timestamp AND hit.correct IS NULL)::int AS unobserved
  FROM bands b LEFT JOIN windows w ON w.days=b.days
  LEFT JOIN LATERAL (
   SELECT a.correct FROM "PracticeAttempt" a
   WHERE a."wordId"=w."wordId" AND a.kind='review' AND a."createdAt">=w."startAt"
    AND a."createdAt"<w."endAt" AND a."createdAt"<=${now}::timestamp
   ORDER BY a."createdAt",a.id LIMIT 1
  ) hit ON w."startAt"<=${now}::timestamp
  GROUP BY b.days ORDER BY b.days
 `);
 return {asOf:now.toISOString(),from:from.toISOString(),windowDays:retentionWindowDays,rows:rows.map(retentionRates)};
}

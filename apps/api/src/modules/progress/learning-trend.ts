import {Prisma,type PrismaClient} from '@prisma/client';
import {utcTimestamp} from '../breadth/breadth-retention-observation';
import {dayWindow} from '../breadth/breadth-learning';
import {fillLearningTrend,summarizeLearningWindow,summarizeLearningWeeks,summarizeStrategyWindow,type LearningTrendDay,type TimingCounts} from './learning-trend-rules';
export async function readLearningTrend(db:PrismaClient,now=new Date(),days:14|15|365=365){
 const {date,start}=dayWindow(now),from=new Date(start.getTime()-days*86400000);
 return db.$transaction(async tx=>{
  const [breadth,reviews,timing]=await Promise.all([
   tx.$queryRaw<{date:string;processed:number;promoted:number}[]>(Prisma.sql`
    SELECT to_char("createdAt"+interval '8 hours','YYYY-MM-DD') AS date,
     COUNT(DISTINCT "wordId")::int AS processed,
     COUNT(DISTINCT "wordId") FILTER (WHERE action='known' AND "before"='NEW' AND "after"='PASSIVE')::int AS promoted
    FROM "WordBreadthDecision"
    WHERE action IN ('known','later') AND "createdAt">=${utcTimestamp(from)} AND "createdAt"<${utcTimestamp(start)} GROUP BY 1
   `),
   tx.$queryRaw<{date:string;reviewed:number;correct:number}[]>(Prisma.sql`
    SELECT to_char(day,'YYYY-MM-DD') AS date,COUNT(*)::int AS reviewed,COUNT(*) FILTER (WHERE correct)::int AS correct
    FROM (SELECT DISTINCT ON (date_trunc('day',"createdAt"+interval '8 hours'),"wordId")
     date_trunc('day',"createdAt"+interval '8 hours') AS day,correct
     FROM "PracticeAttempt" WHERE kind='review' AND "createdAt">=${utcTimestamp(from)} AND "createdAt"<${utcTimestamp(start)}
     ORDER BY date_trunc('day',"createdAt"+interval '8 hours'),"wordId","createdAt",id
    ) first_review GROUP BY day
   `),
   tx.$queryRaw<(TimingCounts&{date:string;kind:'breadth'|'review'})[]>(Prisma.sql`
    SELECT to_char("createdAt"+interval '8 hours','YYYY-MM-DD') AS date,'breadth' AS kind,
     COUNT(*)::int AS events,COUNT("activeMillis")::int AS timed,
     COALESCE(SUM("activeMillis"),0)::double precision AS milliseconds,
     COUNT(*) FILTER (WHERE "activeMillis" IS NOT NULL AND action='known' AND "before"='NEW' AND "after"='PASSIVE')::int AS successes
    FROM "WordBreadthDecision"
    WHERE action IN ('known','later') AND "createdAt">=${utcTimestamp(from)} AND "createdAt"<${utcTimestamp(start)} GROUP BY 1
    UNION ALL
    SELECT to_char("createdAt"+interval '8 hours','YYYY-MM-DD') AS date,'review' AS kind,
     COUNT(*)::int AS events,COUNT("activeMillis")::int AS timed,
     COALESCE(SUM("activeMillis"),0)::double precision AS milliseconds,
     COUNT(*) FILTER (WHERE "activeMillis" IS NOT NULL AND correct)::int AS successes
    FROM "PracticeAttempt"
    WHERE kind='review' AND "createdAt">=${utcTimestamp(from)} AND "createdAt"<${utcTimestamp(start)} GROUP BY 1
   `)
  ]);
  const map=new Map<string,LearningTrendDay>();
  for(const r of breadth)map.set(r.date,{...r,reviewed:0,correct:0});
  for(const r of reviews)map.set(r.date,{processed:0,promoted:0,...map.get(r.date),...r});
  const rows=fillLearningTrend(date,days,[...map.values()]);
  return {asOf:now.toISOString(),through:rows[rows.length-1].date,rows,weeks:summarizeLearningWeeks(rows,timing),observation:days===15?summarizeStrategyWindow(rows,timing):undefined,periods:(days===365?[7,30,90,365]:[7,14]).map(n=>summarizeLearningWindow(rows.slice(-n),timing))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

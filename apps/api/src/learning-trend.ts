import {Prisma,type PrismaClient} from '@prisma/client';
import {dayWindow} from './breadth-learning';
import {fillLearningTrend,summarizeLearningTrend,type LearningTrendDay} from './learning-trend-rules';
export async function readLearningTrend(db:PrismaClient,now=new Date()){
 const {date,start}=dayWindow(now),days=90,from=new Date(start.getTime()-days*86400000);
 return db.$transaction(async tx=>{
  const [breadth,reviews]=await Promise.all([
   tx.$queryRaw<{date:string;processed:number;promoted:number}[]>(Prisma.sql`
    SELECT to_char("createdAt"+interval '8 hours','YYYY-MM-DD') AS date,
     COUNT(DISTINCT "wordId")::int AS processed,
     COUNT(DISTINCT "wordId") FILTER (WHERE action='known' AND "before"='NEW' AND "after"='PASSIVE')::int AS promoted
    FROM "WordBreadthDecision"
    WHERE action IN ('known','later') AND "createdAt">=${from}::timestamp AND "createdAt"<${start}::timestamp GROUP BY 1
   `),
   tx.$queryRaw<{date:string;reviewed:number;correct:number}[]>(Prisma.sql`
    SELECT to_char(day,'YYYY-MM-DD') AS date,COUNT(*)::int AS reviewed,COUNT(*) FILTER (WHERE correct)::int AS correct
    FROM (SELECT DISTINCT ON (date_trunc('day',"createdAt"+interval '8 hours'),"wordId")
     date_trunc('day',"createdAt"+interval '8 hours') AS day,correct
     FROM "PracticeAttempt" WHERE kind='review' AND "createdAt">=${from}::timestamp AND "createdAt"<${start}::timestamp
     ORDER BY date_trunc('day',"createdAt"+interval '8 hours'),"wordId","createdAt",id
    ) first_review GROUP BY day
   `)
  ]);
  const map=new Map<string,LearningTrendDay>();
  for(const r of breadth)map.set(r.date,{...r,reviewed:0,correct:0});
  for(const r of reviews)map.set(r.date,{processed:0,promoted:0,...map.get(r.date),...r});
  const rows=fillLearningTrend(date,days,[...map.values()]);
  return {asOf:now.toISOString(),through:rows[rows.length-1].date,rows,periods:[7,30,90].map(days=>summarizeLearningTrend(rows.slice(-days)))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:15000});
}

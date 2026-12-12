import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {readLearningTrend} from './learning-trend';

// Called only by the isolated breadth suite, before the learning history is populated.
export async function verifyLearningTrendTimeZones(db:PrismaClient){
 const start=Date.parse('2029-12-12T00:00:00+08:00'),now=new Date(start+9*3600000);
 const fixtures=[365,15,14,7,0].map(days=>({id:randomUUID(),midnight:start-days*86400000}));
 const ids=fixtures.map(f=>f.id);
 await db.$transaction([
  db.word.createMany({data:ids.map(id=>({id,text:id,normalized:id,meaning:'fixture',mastery:'PASSIVE' as const}))}),
  db.wordBreadthDecision.createMany({data:fixtures.map(({id,midnight})=>({
   id:randomUUID(),wordId:id,action:'known',before:'NEW' as const,after:'PASSIVE' as const,
   createdAt:new Date(midnight+3600000),activeMillis:1000
  }))}),
  db.practiceAttempt.createMany({data:fixtures.flatMap(({id,midnight})=>[1,9].map(hour=>({
   id:randomUUID(),wordId:id,kind:'review',correct:hour===9,createdAt:new Date(midnight+hour*3600000),activeMillis:2000
  })))})
 ]);
 try{
  for(const zone of ['UTC','Asia/Shanghai']){
   const url=new URL(process.env.DATABASE_URL!);
   url.searchParams.set('connection_limit','1');
   const client=new PrismaClient({datasourceUrl:url.toString()});
   try{
    await client.$queryRaw`SELECT set_config('TimeZone',${zone},false)`;
    const weekly=await readLearningTrend(client,now,14);
    const strategy=await readLearningTrend(client,now,15);
    const annual=await readLearningTrend(client,now,365);
    for(const [trend,date] of [[weekly,'2029-11-28'],[strategy,'2029-11-27'],[annual,'2028-12-12']] as const){
     assert.deepEqual(trend.rows[0],{date,processed:1,promoted:1,reviewed:1,correct:0},zone);
     assert.equal(trend.through,'2029-12-11',zone);
     assert.deepEqual(trend.weeks,annual.weeks,zone);
    }
    for(const week of [weekly.weeks.previous,weekly.weeks.recent]){
     assert.equal(week.promoted,1,zone);
     assert.equal(week.reviewed,1,zone);
     assert.equal(week.recallRate,0,zone);
     assert.equal(week.timing.breadth.events,1,zone);
     assert.equal(week.timing.review.events,2,zone);
    }
    assert.equal(strategy.observation?.baseline.promoted,2,zone);
    assert.equal(annual.periods.at(-1)?.promoted,4,zone);
    const [actual]=await client.$queryRaw<{zone:string}[]>`SELECT current_setting('TimeZone') AS zone`;
    assert.equal(actual.zone,zone);
   }finally{await client.$disconnect()}
  }
 }finally{
  await db.$transaction([
   db.practiceAttempt.deleteMany({where:{wordId:{in:ids}}}),
   db.wordBreadthDecision.deleteMany({where:{wordId:{in:ids}}}),
   db.word.deleteMany({where:{id:{in:ids}}})
  ]);
 }
 console.log('Verified weekly, strategy and annual learning trend boundaries under UTC and Asia/Shanghai PostgreSQL sessions.');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {fillLearningTrend,summarizeLearningTrend,summarizeTimedActivity,summarizeLearningWeeks,summarizeStrategyWindow,strategyWindowEnd} from './learning-trend-rules';
test('fills complete calendar days including inactive days and excludes today',()=>{
 const rows=fillLearningTrend('2026-12-10',3,[{date:'2026-12-08',processed:12,promoted:8,reviewed:4,correct:3},{date:'2026-12-10',processed:99,promoted:99,reviewed:99,correct:99}]);
 assert.deepEqual(rows.map(r=>r.date),['2026-12-07','2026-12-08','2026-12-09']);
 assert.deepEqual(rows.map(r=>r.promoted),[0,8,0]);
});
test('aggregates weighted first-recall rate and keeps missing evidence unknown',()=>{
 const rows=[{date:'2026-12-07',processed:20,promoted:10,reviewed:10,correct:9},{date:'2026-12-08',processed:0,promoted:0,reviewed:2,correct:0},{date:'2026-12-09',processed:0,promoted:0,reviewed:0,correct:0}];
 assert.deepEqual(summarizeLearningTrend(rows),{processed:20,promoted:10,reviewed:12,correct:9,activeDays:2,days:3,recallRate:75,promotionsPerActiveDay:5});
 assert.equal(summarizeLearningTrend(rows.slice(-1)).recallRate,null);
 assert.equal(summarizeLearningTrend(rows.slice(-1)).promotionsPerActiveDay,null);
});

test('timing coverage and throughput use only matched events, not all learning counts',()=>{
 const a=summarizeTimedActivity([{events:100,timed:5,milliseconds:60000,successes:2},{events:5,timed:5,milliseconds:120000,successes:3}]);
 assert.equal(a.coverage,9.5);assert.equal(a.activeMinutes,3);assert.equal(a.secondsPerEvent,18);assert.equal(a.eventsPerHour,200);assert.equal(a.successesPerHour,100);
 assert.equal(summarizeTimedActivity([{events:10,timed:0,milliseconds:0,successes:0}]).activeMinutes,null);
 assert.equal(summarizeTimedActivity([{events:1,timed:1,milliseconds:60000,successes:0}]).eventsPerHour,null);
 assert.equal(summarizeTimedActivity([{events:5,timed:5,milliseconds:60000,successes:0}]).successesPerHour,0);
 assert.equal(summarizeTimedActivity([]).coverage,null);
});

test('annual window spans 365 complete days without losing or duplicating dated evidence',()=>{
 const rows=fillLearningTrend('2026-12-10',365,[
  {date:'2025-12-09',processed:99,promoted:99,reviewed:99,correct:99},
  {date:'2025-12-10',processed:12,promoted:8,reviewed:4,correct:3},
  {date:'2026-12-09',processed:6,promoted:4,reviewed:2,correct:0},
  {date:'2026-12-10',processed:99,promoted:99,reviewed:99,correct:99}
 ]);
 assert.equal(rows.length,365);
 assert.equal(rows[0].date,'2025-12-10');assert.equal(rows.at(-1)?.date,'2026-12-09');
 assert.equal(summarizeLearningTrend(rows).promoted,12);
 assert.equal(summarizeLearningTrend(rows).recallRate,50);
 assert.equal(summarizeLearningTrend(rows.slice(-90)).promoted,4);
 assert.equal(summarizeLearningTrend(rows).activeDays,2);
});

test('weekly windows isolate actual first recalls and timed evidence at both boundaries',()=>{
 const rows=fillLearningTrend('2026-12-10',14,[{date:'2026-12-02',processed:3,promoted:2,reviewed:3,correct:2},{date:'2026-12-03',processed:4,promoted:3,reviewed:2,correct:1}]);
 const timed=(date:string,kind:'breadth'|'review',milliseconds:number)=>({date,kind,events:2,timed:1,milliseconds,successes:1});
 const r=summarizeLearningWeeks(rows,[timed('2026-11-25','breadth',99000),timed('2026-12-02','review',12000),timed('2026-12-03','breadth',24000),timed('2026-12-10','review',99000)]);
 assert.equal(r.previous.start,'2026-11-26');assert.equal(r.previous.end,'2026-12-02');assert.equal(r.recent.start,'2026-12-03');assert.equal(r.recent.end,'2026-12-09');
 assert.equal(r.previous.recallRate,66.7);assert.equal(r.recent.recallRate,50);assert.equal(r.previous.timing.review.milliseconds,12000);assert.equal(r.recent.timing.breadth.milliseconds,24000);assert.equal(r.recent.timing.review.activeMinutes,null);assert.equal(r.previous.timing.breadth.coverage,null);
});

test('strategy snapshot excludes adjustment day from both counts and timing',()=>{
 const rows=fillLearningTrend('2026-12-18',15,[
  {date:'2026-12-09',processed:4,promoted:3,reviewed:4,correct:2},
  {date:'2026-12-10',processed:999,promoted:999,reviewed:999,correct:999},
  {date:'2026-12-11',processed:5,promoted:4,reviewed:5,correct:4}
 ]);
 const timed=(date:string,milliseconds:number)=>({date,kind:'breadth' as const,events:5,timed:5,milliseconds,successes:3});
 const result=summarizeStrategyWindow(rows,[timed('2026-12-09',60000),timed('2026-12-10',999999),timed('2026-12-11',120000)]);
 assert.equal(result.baseline.start,'2026-12-03');assert.equal(result.baseline.end,'2026-12-09');
 assert.equal(result.followup.start,'2026-12-11');assert.equal(result.followup.end,'2026-12-17');
 assert.equal(result.baseline.promoted,3);assert.equal(result.followup.promoted,4);
 assert.equal(result.baseline.timing.breadth.milliseconds,60000);assert.equal(result.followup.timing.breadth.milliseconds,120000);
 assert.equal(result.followup.timing.breadth.successesPerHour,90);
 assert.equal(result.baseline.timing.review.coverage,null);
 assert.equal(strategyWindowEnd('2026-12-10').toISOString(),'2026-12-17T16:00:00.000Z');
 assert.throws(()=>summarizeStrategyWindow(rows.slice(1),[]));
 assert.throws(()=>strategyWindowEnd('2026-02-30'));
});

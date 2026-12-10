import test from 'node:test';
import assert from 'node:assert/strict';
import {fillLearningTrend,summarizeLearningTrend,summarizeTimedActivity} from './learning-trend-rules';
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

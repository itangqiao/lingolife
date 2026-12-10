import test from 'node:test';
import assert from 'node:assert/strict';
import {fillLearningTrend,summarizeLearningTrend} from './learning-trend-rules';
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

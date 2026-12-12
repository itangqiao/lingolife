import test from 'node:test';
import assert from 'node:assert/strict';
import {ageDays,median,backlogBucket,cycleStats} from './studio-efficiency';
test('backlog buckets have explicit day boundaries',()=>{
 assert.equal(backlogBucket(6.99),'under7');assert.equal(backlogBucket(7),'7to29');assert.equal(backlogBucket(29.99),'7to29');assert.equal(backlogBucket(30),'30plus');
 assert.equal(ageDays(new Date('2026-12-01'),new Date('2026-12-08')),7);
});
test('completion cycles exclude missing or impossible historical completion timestamps',()=>{
 const createdAt=new Date('2026-12-01');
 assert.deepEqual(cycleStats([{createdAt,completedAt:null},{createdAt,completedAt:new Date('2026-11-30')},{createdAt,completedAt:new Date('2026-12-03')},{createdAt,completedAt:new Date('2026-12-05')}]),{sample:2,medianDays:3});
 assert.equal(median([]),null);assert.equal(median([7,1,3]),3);
});

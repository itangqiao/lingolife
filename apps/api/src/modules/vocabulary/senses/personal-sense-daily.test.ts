import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyTask, localDayKey, suggestedQuizMode } from './personal-sense-daily';
test('daily goals are bounded by available tasks and recorded activity',()=>{
 assert.deepEqual(dailyTask(3,20),{done:3,available:20,goal:10,remaining:7});
 assert.equal(dailyTask(3,2).remaining,2);
 assert.equal(dailyTask(0,0).remaining,0);
 assert.equal(dailyTask(11,20).remaining,0);
});
test('daily activity uses selected local calendar date',()=>{
 const date=new Date('2026-12-08T16:00:00Z');
 assert.equal(localDayKey(date,'Asia/Shanghai'),'2026-12-09');
 assert.equal(localDayKey(date,'Asia/Tokyo'),'2026-12-09');
 assert.equal(localDayKey(date,'UTC'),'2026-12-08');
 assert.equal(localDayKey(new Date('2026-11-01T05:30:00Z'),'America/New_York'),'2026-11-01');
});
test('quiz mode follows available material and recent errors',()=>{
 assert.equal(suggestedQuizMode(3,1,4,4),'meaning');
 assert.equal(suggestedQuizMode(1,3,4,4),'blank');
 assert.equal(suggestedQuizMode(2,2,4,4),'mixed');
 assert.equal(suggestedQuizMode(0,0,0,4),'blank');
 assert.equal(suggestedQuizMode(0,0,4,0),'meaning');
});

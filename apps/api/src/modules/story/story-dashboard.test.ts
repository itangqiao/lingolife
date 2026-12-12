import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyRoute } from './story-dashboard';
const blank={nextChapter:false,due:0,fresh:0,availableUsage:0,unlockedRoles:0,activeRoles:0,dailyRead:false,dailyReview:false,dailyChoice:false,dailyExpress:false,dailyTalk:false,listeningAvailable:0,listeningToday:0,rewards:0};
test('cold start recommends actual unlocked reading rather than unavailable exercises',()=>{
 const route=buildDailyRoute({...blank,nextChapter:true});
 assert.equal(route.next,'reading');assert.equal(route.steps.find(s=>s.id==='review')?.status,'waiting');
 assert.equal(route.steps.find(s=>s.id==='role')?.status,'waiting');
});
test('due review takes precedence even when the daily review target has already been met',()=>{
 const route=buildDailyRoute({...blank,nextChapter:true,due:2,dailyReview:true});
 assert.equal(route.next,'review');assert.equal(route.steps[0].id,'review');
});
test('completed goals, unavailable exercises and reward count remain distinct',()=>{
 const route=buildDailyRoute({...blank,dailyRead:true,dailyReview:true,dailyChoice:true,dailyExpress:true,dailyTalk:true,listeningToday:1,rewards:3});
 assert.equal(route.next,null);assert.equal(route.rewards,3);assert.ok(route.steps.every(s=>s.status==='done'));
 assert.equal(buildDailyRoute({...blank,availableUsage:1}).next,'usage');
 assert.equal(buildDailyRoute({...blank,unlockedRoles:1,activeRoles:1}).next,'role');
});

test('listening is recommended when unlocked after reading and becomes done on actual submission',()=>{
 assert.equal(buildDailyRoute({...blank,listeningAvailable:1}).next,'listening');
 assert.equal(buildDailyRoute({...blank,listeningAvailable:1,listeningToday:1}).steps.find(s=>s.id==='listening')?.status,'done');
});

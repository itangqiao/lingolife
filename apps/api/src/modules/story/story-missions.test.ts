import { test } from 'node:test';
import assert from 'node:assert/strict';
import { missionDay, missionView, readMissions } from './story-missions';
import type { PrismaClient } from '@prisma/client';
const empty={chapters:0,correctChapters:0,reviews:0,choices:0,expressions:0,dialogues:0,events:0,places:0,activities:0,job:0,home:0};
test('real UTC+8 calendar rolls over independently of simulated day',()=>{
 assert.equal(missionDay(new Date('2026-12-09T15:59:59Z')).date,'2026-12-09');
 assert.equal(missionDay(new Date('2026-12-09T16:00:00Z')).date,'2026-12-10');
});
test('mission chain requires previous claim and claimed points are separate',()=>{
 const date='2026-12-09';
 const first=missionView(empty,{...empty,chapters:3},empty,[],date,1);
 assert.equal(first.items.find(m=>m.id==='first-chapter')?.status,'ready');
 assert.equal(first.items.find(m=>m.id==='three-chapters')?.status,'locked');
 const second=missionView(empty,{...empty,chapters:3},empty,[{missionId:'first-chapter',period:'lifetime',points:30,category:'learning',claimedAt:new Date()},{missionId:'day-event',period:'day:1',points:10,category:'world',claimedAt:new Date()}],date,2);
 assert.equal(second.items.find(m=>m.id==='three-chapters')?.status,'ready');
 assert.equal(second.items.find(m=>m.id==='day-event')?.status,'in-progress');
 assert.deepEqual(second.points,{learning:30,world:10});
});
test('real learning tasks deduplicate senses and exclude simulated actions and short conversations',async()=>{
 const now=new Date('2026-12-09T08:00:00Z'),old=new Date('2026-12-08T08:00:00Z');
 const db={storyWorldState:{findUnique:async()=>({day:3})},storyChapterCompletion:{findMany:async()=>[{chapterIndex:0,correct:true,createdAt:old}]},senseReviewLog:{findMany:async()=>[{senseId:'one',reviewedAt:now},{senseId:'one',reviewedAt:now},{senseId:'two',reviewedAt:old}]},senseUsageAttempt:{findMany:async()=>[{senseId:'one',kind:'choice',correct:false,createdAt:now},{senseId:'two',kind:'choice',correct:true,createdAt:now}]},storyRoleSession:{findMany:async()=>[{scenarioId:'one',turns:[{role:'user'}],updatedAt:now}]},storyWorldDecision:{findMany:async()=>[]},storyLifeAction:{findMany:async()=>[{id:'a',activityId:'study',day:3,createdAt:now,snapshot:{kind:'study',placeId:'library',slots:2,cash:0}}]},storyMissionClaim:{findMany:async()=>[]}} as unknown as PrismaClient;
 const m=await readMissions(db,'A2',now);
 assert.equal(m.items.find(m=>m.id==='daily-read')?.current,0);
 assert.equal(m.items.find(m=>m.id==='daily-review')?.current,1);
 assert.equal(m.items.find(m=>m.id==='daily-choice')?.current,1);
 assert.equal(m.items.find(m=>m.id==='daily-express')?.current,0);
 assert.equal(m.items.find(m=>m.id==='daily-talk')?.current,0);
 assert.equal(m.items.find(m=>m.id==='day-activity')?.current,1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyCard, Rating } from 'ts-fsrs';
import { scheduleSense, senseDueQueue } from './sense-srs';
import type { PrismaClient } from '@prisma/client';
test('pinned FSRS produces distinct due times from genuine recall ratings',()=>{
 const now=new Date('2026-12-09T08:00:00Z');
 const again=scheduleSense(createEmptyCard(now),Rating.Again,now);
 const good=scheduleSense(createEmptyCard(now),Rating.Good,now);
 const easy=scheduleSense(createEmptyCard(now),Rating.Easy,now);
 assert.ok(again.due.getTime()>now.getTime());
 assert.ok(good.due.getTime()>again.due.getTime());
 assert.ok(easy.due.getTime()>good.due.getTime());
 assert.equal(good.reps,1);
});
test('queue admits real sense feedback only and prioritizes due cards over new ones',async()=>{
 const now=new Date('2026-12-09T08:00:00Z');
 const target=(senseId:string,feedback:{target:string;understood:boolean;recall:string|null}[])=>({senseId,surface:'charge',sense:{meaning:senseId,cefr:'A2'},revision:{id:'a2-01:v1',chapterId:'a2-01',title:'Fixture',payload:{scenes:[{paragraphs:['They charge a fee.']}]},feedback}});
 const yes=[{target:'charge',understood:true,recall:null}];
 const db={storyRevisionTarget:{findMany:async()=>[target('new',yes),target('due',yes),target('future',yes),target('other-sense',[{target:'different',understood:true,recall:'known'}])]},senseReviewCard:{findMany:async()=>[{senseId:'due',dueAt:new Date(now.getTime()-1000),version:2},{senseId:'future',dueAt:new Date(now.getTime()+1000),version:1}]}} as unknown as PrismaClient;
 const q=await senseDueQueue(db,'A2',now);
 assert.deepEqual(q.items.map(c=>c.senseId),['due','new']);
 assert.equal(q.due,1);assert.equal(q.newCount,1);assert.equal(q.upcoming,1);
 assert.equal(q.items[0].version,2);
 assert.equal(q.items[1].context,'They charge a fee.');
});

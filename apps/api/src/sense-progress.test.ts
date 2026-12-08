import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PrismaClient } from '@prisma/client';
import { readSenseProgress, summarizeSense, sensePriority, type SenseSignal } from './sense-progress';
const signal=(senseId:string,chapterId:string,recall:string|null):SenseSignal=>({senseId,chapterId,revisionId:chapterId+':v1',lookedUp:true,understood:true,recall});
test('absence, explicit understanding and recall are distinct evidence states',()=>{
 assert.equal(summarizeSense([]).status,'unassessed');
 assert.equal(summarizeSense([{...signal('a','c',null),understood:false}]).status,'looked-up');
 assert.equal(summarizeSense([signal('a','c',null)]).status,'understood');
 assert.equal(summarizeSense([signal('a','c','known')]).status,'recalled');
 assert.equal(summarizeSense([signal('a','c','missed')]).status,'needs-review');
});
test('conflicting chapter evidence is preserved and repeated revisions do not inflate context count',()=>{
 const p=summarizeSense([signal('a','c','known'),{...signal('a','c','missed'),revisionId:'c:v2'}]);
 assert.equal(p.status,'mixed');
 assert.equal(p.contexts,1);assert.equal(p.known,1);assert.equal(p.missed,1);
 assert.ok(sensePriority(p)>sensePriority(summarizeSense([signal('a','c','known')])));
});
test('same spelling does not copy evidence to another sense, and query is level-scoped',async()=>{
 let where:unknown;
 const db={storyRevisionTarget:{findMany:async(args:{where:unknown})=>{
  where=args.where;
  return [
   {senseId:'charge-fee',surface:'charge',revision:{id:'a2-01:v1',chapterId:'a2-01',feedback:[{target:'charge',lookedUp:true,understood:true,recall:'known'}]}},
   {senseId:'charge-accuse',surface:'charge',revision:{id:'a2-02:v1',chapterId:'a2-02',feedback:[{target:'charge',lookedUp:true,understood:false,recall:'missed'}]}},
   {senseId:'charge-electric',surface:'charge',revision:{id:'a2-03:v1',chapterId:'a2-03',feedback:[{target:'another',lookedUp:true,understood:true,recall:'known'}]}}
  ];
 }}} as unknown as PrismaClient;
 const result=await readSenseProgress(db,['charge-fee','charge-accuse','charge-electric'],{level:'A2',beforeIndex:3});
 assert.equal(result.get('charge-fee')?.status,'recalled');
 assert.equal(result.get('charge-accuse')?.status,'needs-review');
 assert.equal(result.get('charge-electric')?.status,'unassessed');
 assert.ok(JSON.stringify(where).includes('"level":"A2"'));
 assert.ok(JSON.stringify(where).includes('"chapterIndex":{"lt":3}'));
});

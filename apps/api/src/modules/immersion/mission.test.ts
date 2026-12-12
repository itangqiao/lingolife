import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { Mastery } from '@prisma/client';
import { AppController, Database } from '../../routes';
test('mission saves answer and mastery together',async()=>{let answer='',mastery:Mastery|undefined;const tx={word:{findUnique:async()=>({id:'w'}),update:async(x:{data:{mastery:Mastery}})=>{mastery=x.data.mastery}},missionAnswer:{upsert:async(x:{create:{answer:string}})=>{answer=x.create.answer}}};const db={$transaction:async(fn:(v:unknown)=>unknown)=>fn(tx)} as unknown as Database;await new AppController(db).missionSave('w',{answer:'I can handle it.',mastery:Mastery.ACTIVE});assert.equal(answer,'I can handle it.');assert.equal(mastery,Mastery.ACTIVE)});
test('mission rejects a missing word',async()=>{const tx={word:{findUnique:async()=>null}};const db={$transaction:async(fn:(v:unknown)=>unknown)=>fn(tx)} as unknown as Database;await assert.rejects(()=>new AppController(db).missionSave('missing',{answer:'test',mastery:Mastery.NEW}),/词汇不存在/)});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AppController, Database } from './routes';

test('repeated attempt does not write twice', async()=>{
  let writes=0;
  const existing={id:'one',wordId:'w',kind:'review',correct:true};
  const tx={practiceAttempt:{findUnique:async()=>existing,create:async()=>{writes++}}};
  const db={$transaction:async(fn:(value:unknown)=>unknown)=>fn(tx)} as unknown as Database;
  await new AppController(db).practiceAttempt(existing);
  assert.equal(writes,0);
});
test('rejects retry with conflicting content', async()=>{
  const tx={practiceAttempt:{findUnique:async()=>({id:'one',wordId:'w',kind:'review',correct:false})}};
  const db={$transaction:async(fn:(value:unknown)=>unknown)=>fn(tx)} as unknown as Database;
  await assert.rejects(()=>new AppController(db).practiceAttempt({id:'one',wordId:'w',kind:'review',correct:true}),/编号冲突/);
});
test('review schedules next interval without changing mastery', async()=>{
  let update:any;
  const tx={practiceAttempt:{findUnique:async()=>null,create:async()=>({})},word:{findUnique:async()=>({id:'w',meaning:'测试释义'})},reviewSchedule:{findUnique:async()=>({step:1}),upsert:async(value:unknown)=>{update=value}}};
  const db={$transaction:async(fn:(value:unknown)=>unknown)=>fn(tx)} as unknown as Database;
  const before=Date.now();await new AppController(db).practiceAttempt({id:'one',wordId:'w',kind:'review',correct:true});
  assert.equal(update.update.step,2);
  assert.ok(update.update.dueAt.getTime()>=before+7*86400000);
});

test('blank definitions cannot produce meaning recall evidence',async()=>{
 let writes=0;
 const tx={practiceAttempt:{findUnique:async()=>null,create:async()=>{writes++}},word:{findUnique:async()=>({id:'w',meaning:'  '})}};
 const db={$transaction:async(fn:(value:unknown)=>unknown)=>fn(tx)} as unknown as Database;
 for(const kind of ['choice','meaning','review'])await assert.rejects(()=>new AppController(db).practiceAttempt({id:'one',wordId:'w',kind,correct:true}),/待补释义/);
 assert.equal(writes,0);
});

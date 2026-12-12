import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AppController, Database } from './routes';
import { nextReview, summarizePractice } from './modules/practice/history';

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

test('latest non-review answer overrides legacy mistakes without losing aggregate totals', () => {
  const result = summarizePractice([
    { wordId: 'a', kind: 'review', correct: false },
    { wordId: 'b', kind: 'meaning', correct: false },
    { wordId: 'a', kind: 'mistakes', correct: true },
    { wordId: 'b', kind: 'choice', correct: true },
    { wordId: 'a', kind: 'listen', correct: false },
    { wordId: 'c', kind: 'review', correct: true },
  ], { practiceCompleted: 5, practiceCorrect: 2, mistakes: ['a', 'c', 'c', null, 1] });
  assert.deepEqual(result, { mistakes: ['b', 'c'], completed: 9, correct: 4 });
});

test('empty and non-list legacy mistakes contribute no entries', () => {
  assert.deepEqual(summarizePractice([], null), { mistakes: [], completed: 0, correct: 0 });
  assert.deepEqual(summarizePractice([], { practiceCompleted: 1, practiceCorrect: 1, mistakes: {} }),
    { mistakes: [], completed: 1, correct: 1 });
});

test('review intervals start at three days on success, cap at thirty and reset on error', () => {
  const now = Date.parse('2026-03-07T15:30:00Z');
  for (const [previous, correct, step, days] of [
    [undefined, true, 1, 3], [1, true, 2, 7], [2, true, 3, 14],
    [3, true, 4, 30], [4, true, 4, 30], [4, false, 0, 1],
  ] as const) {
    assert.deepEqual(nextReview(previous, correct, now), { step, dueAt: new Date(now + days * 86_400_000) });
  }
});

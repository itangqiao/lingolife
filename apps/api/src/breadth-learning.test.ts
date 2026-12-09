import test from 'node:test';
import assert from 'node:assert/strict';
import { dayWindow, duePriority, nextDefer, summarizeBreadth } from './breadth-learning';
test('daily boundary is UTC+8, independent of server timezone',()=>{
 const before=dayWindow(new Date('2026-12-09T15:59:59Z')),after=dayWindow(new Date('2026-12-09T16:00:00Z'));
 assert.equal(before.date,'2026-12-09');assert.equal(after.date,'2026-12-10');
 assert.equal(after.start.toISOString(),'2026-12-09T16:00:00.000Z');
});
test('defer intervals grow 1, 3, 7 days then cap; due words precede fresh words',()=>{
 const now=new Date('2026-12-09T00:00:00Z');
 for(const [prev,days] of [[0,1],[1,3],[2,7],[3,7]]){
  const next=nextDefer(prev,now);assert.equal(next.dueAt.getTime()-now.getTime(),days*86400000);
  assert.equal(duePriority(next.dueAt,now),2);
  assert.equal(duePriority(next.dueAt,next.dueAt),0);
 }
 assert.equal(duePriority(null,now),1);
});
test('counts unique words and promotions separately from actual actions',()=>{
 const events=[
  {wordId:'a',action:'later',before:'NEW',after:'NEW'},
  {wordId:'a',action:'known',before:'NEW',after:'PASSIVE'},
  {wordId:'a',action:'known',before:'PASSIVE',after:'PASSIVE'},
  {wordId:'b',action:'known',before:'ACTIVE',after:'ACTIVE'}
 ] as const;
 assert.deepEqual(summarizeBreadth([...events]),{actions:4,words:2,known:2,later:1,promoted:1});
});

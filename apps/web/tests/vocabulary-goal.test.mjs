import test from 'node:test';
import assert from 'node:assert/strict';
import {createVocabularyGoal,readVocabularyGoal,goalProgress} from '../src/features/vocabulary/model/vocabulary-goal.ts';
test('fixed deadline and baseline survive refresh and elapsed days',()=>{
 const plan=createVocabularyGoal('2026-12-10',2000,180);
 assert.deepEqual(readVocabularyGoal(JSON.stringify(plan)),plan);
 const p=goalProgress(plan,'2027-01-09',3000);
 assert.equal(p.elapsed,30);assert.equal(p.left,150);assert.equal(p.deadline,'2027-06-08');assert.equal(p.expected,3333);assert.equal(p.difference,-333);assert.equal(p.requiredPerDay,46.7);assert.equal(p.status,'behind');
 assert.equal(goalProgress(plan,'2027-01-09',3400).status,'on-track');
});
test('initial observation, overdue, goal reached and lost stock remain distinguishable',()=>{
 const plan=createVocabularyGoal('2026-12-10',2000,180);
 assert.equal(goalProgress(plan,'2026-12-10',1900).status,'initial');
 assert.equal(goalProgress(plan,'2026-12-17',2300).status,'slightly-behind');
 assert.equal(goalProgress(plan,'2027-06-08',9000).status,'overdue');
 assert.equal(goalProgress(plan,'2027-06-08',9000).requiredPerDay,null);
 assert.equal(goalProgress(plan,'2027-06-08',10000).status,'reached');
 assert.equal(goalProgress(plan,'2026-12-09',2000),null);
});
test('invalid local values and invalid dates are rejected',()=>{
 assert.equal(readVocabularyGoal('broken'),null);
 assert.equal(createVocabularyGoal('2027-02-30',2000,180),null);
 assert.equal(createVocabularyGoal('2026-12-10',-1,180),null);
 assert.equal(createVocabularyGoal('2026-12-10',10000,180),null);
 assert.equal(createVocabularyGoal('2026-12-10',2000,5),null);
});
test('all valid starting counts reach the exact goal on the deadline',()=>{
 for(const duration of [180,365,730]){
  const end=new Date(Date.parse('2026-12-10T00:00:00Z')+duration*86400000).toISOString().slice(0,10);
  for(let count=0;count<10000;count+=17){
   const p=goalProgress(createVocabularyGoal('2026-12-10',count,duration),end,9999);
   assert.equal(p.expected,10000);assert.equal(p.difference,-1);
  }
 }
});

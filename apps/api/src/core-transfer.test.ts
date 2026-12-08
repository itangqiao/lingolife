import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transferQuestions } from './core-transfer-content';
import { planTransfer,transferEvidence,type TransferAttempt } from './core-transfer';
const attempt=(id:string,questionId:string,selected:number,date:string):TransferAttempt=>{
 const q=transferQuestions.find(q=>q.id===questionId)!;
 return {id,questionId,level:q.level,selected,correct:selected===q.correct,createdAt:new Date(date)};
};
test('24 original scenes cover twelve expressions, two domains per expression',()=>{
 assert.equal(transferQuestions.length,24);
 assert.equal(new Set(transferQuestions.map(q=>q.id)).size,24);
 assert.equal(new Set(transferQuestions.map(q=>q.itemId)).size,12);
 for(const level of ['A2','B1','B2'] as const){
  const questions=transferQuestions.filter(q=>q.level===level);
  assert.equal(questions.length,8);
  for(const q of questions){
   assert.equal(q.options[q.correct],q.phrase);
   assert.equal(new Set(q.options).size,3);
   assert.ok(q.sentence.includes('____')&&q.translation&&q.why);
   assert.equal(questions.filter(t=>t.itemId===q.itemId&&t.domain!==q.domain).length,1);
  }
  const plan=planTransfer(level,[]);
  assert.equal(plan.questions.length,4);
  assert.equal(new Set(plan.questions.map(q=>q.id.split(':')[0])).size,4);
  assert.ok(plan.questions.every(q=>!('correct' in q)&&!('phrase' in q)&&!('translation' in q)&&!('why' in q)));
 }
});
test('recent misses take priority, successful scenes do not transfer to untested scenarios',()=>{
 const q=transferQuestions.find(q=>q.itemId==='address-issue')!;
 const miss=attempt('miss',q.id,(q.correct+1)%3,'2026-01-01');
 const plan=planTransfer('B1',[miss,miss]);
 assert.equal(plan.questions[0].id,q.id);
 assert.equal(plan.summary.attempts,1);assert.equal(plan.summary.missed,1);
 const recovered=attempt('ok',q.id,q.correct,'2026-01-02');
 const evidence=transferEvidence([miss,recovered]);
 assert.equal(evidence.find(e=>e.questionId===q.id)?.latestCorrect,true);
 assert.equal(evidence.find(e=>e.itemId===q.itemId&&e.questionId!==q.id)?.latestCorrect,null);
 assert.equal(planTransfer('A2',[miss,recovered]).summary.attempts,0);
 const next=planTransfer('B1',[miss,recovered]);
 assert.ok(next.questions.every(x=>x.id!==q.id));
});

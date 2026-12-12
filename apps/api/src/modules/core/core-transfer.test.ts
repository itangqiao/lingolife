import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relationNodes, relationQuestions } from './core-relations';
import { transferQuestions } from './core-transfer-content';
import { planTransfer,transferEvidence,type TransferAttempt } from './core-transfer';
const attempt=(id:string,questionId:string,selected:number,date:string):TransferAttempt=>{
 const q=transferQuestions.find(q=>q.id===questionId)!;
 return {id,questionId,level:q.level,selected,correct:selected===q.correct,createdAt:new Date(date)};
};
test('208 original scenes cover one hundred and four expressions, two domains per expression',()=>{
 assert.equal(transferQuestions.length,208);
 assert.equal(new Set(transferQuestions.map(q=>q.id)).size,208);
 assert.equal(new Set(transferQuestions.map(q=>q.itemId)).size,104);
 for(const level of ['A2','B1','B2'] as const){
  const questions=transferQuestions.filter(q=>q.level===level);
  assert.equal(questions.length,level==='A2'?48:level==='B1'?72:88);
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

test('60 relations have explicit anchor, five relation categories and independent scoring',()=>{
 assert.equal(relationNodes.length,60);assert.equal(new Set(relationNodes.map(n=>n.id)).size,60);
 assert.equal(new Set(relationNodes.map(n=>n.kind)).size,5);
 for(const node of relationNodes){
  assert.ok(node.anchor&&node.anchorMeaning&&node.example&&node.translation&&node.note);
  assert.ok(node.anchorSources.length>=4);
  assert.equal(relationNodes.filter(n=>n.itemId===node.itemId).length,2);
 }
 for(const level of ['A2','B1','B2'] as const){
  const q=relationQuestions.filter(q=>q.level===level);assert.equal(q.length,20);
  assert.ok(q.every(x=>x.options[x.correct]&&new Set(x.options).size===3));
  const plan=planTransfer(level,[],'relations');assert.equal(plan.questions.length,4);
  assert.ok(plan.questions.every(x=>x.domain==='词汇关系辨析'&&!('correct' in x)&&!('translation' in x)));
 }
 const q=relationQuestions.find(q=>q.itemId==='address-issue')!;
 const row:TransferAttempt={id:'relation-miss',questionId:q.id,level:q.level,selected:(q.correct+1)%3,correct:false,createdAt:new Date('2026-01-01')};
 assert.equal(planTransfer('B1',[row],'relations').questions[0].id,q.id);
 assert.equal(planTransfer('B1',[row],'relations').summary.missed,1);
 assert.equal(planTransfer('B1',[row]).summary.attempts,0);
 assert.equal(transferEvidence([row],'relations').find(x=>x.questionId===q.id)?.latestCorrect,false);
});

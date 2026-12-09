import test from 'node:test';
import assert from 'node:assert/strict';
import { flowKinds,flowLevels,flowQuestions,publicFlowQuestion,gradeFlow,orderFlow } from './connected-speech-content';
test('every level has one original lesson for each connected speech category',()=>{
 assert.equal(flowQuestions.length,15);
 assert.equal(new Set(flowQuestions.map(q=>q.id)).size,15);
 for(const kind of flowKinds)for(const level of flowLevels)assert.equal(flowQuestions.filter(q=>q.kind===kind&&q.level===level).length,1);
 for(const q of flowQuestions){
  assert.equal(q.options.length,3);
  assert.equal(new Set(q.options).size,3);
  assert.equal(q.options[q.answer],q.target);
  assert.equal(q.prompt.replace('____',q.target),q.speech);
  assert.equal(gradeFlow(q.id,q.answer)?.correct,true);
  assert.equal(gradeFlow(q.id,(q.answer+1)%3)?.correct,false);
  assert.equal(gradeFlow(q.id,3),null);
  assert.ok(!('answer' in publicFlowQuestion(q)));
 }
 assert.equal(gradeFlow('unknown',0),null);
});
test('latest mistakes precede unpracticed and correct questions',()=>{
 const [a,b,c,d]=flowQuestions;
 const recent=[{questionId:a.id,correct:true},{questionId:b.id,correct:false},{questionId:a.id,correct:false},{questionId:d.id,correct:true}];
 assert.deepEqual(orderFlow([a,b,c,d],recent).map(q=>q.id),[b.id,c.id,a.id,d.id]);
});

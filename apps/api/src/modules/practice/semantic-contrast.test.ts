import test from 'node:test';
import assert from 'node:assert/strict';
import {semanticGroups,semanticQuestions,semanticForWord,publicSemanticQuestion,rankSemantic,filterSemanticQuestions,semanticKinds} from './semantic-contrast';
test('versioned teaching examples and questions cover each member, with unique in-group options',()=>{
 assert.equal(semanticGroups.length,10);assert.equal(semanticQuestions.length,33);
 assert.equal(new Set(semanticQuestions.map(q=>q.id)).size,33);
 for(const group of semanticGroups){
  const members=new Set(group.members.map(m=>m.word));assert.equal(members.size,group.members.length);
  for(const member of group.members){
   assert.ok(member.meaning&&member.usage&&member.translation&&member.collocation);
   const q=semanticQuestions.find(q=>q.groupId===group.id&&q.expected===member.word)!;
   assert.ok(q,member.word);assert.ok(q.options.length>=2&&q.options.length<=4);
   assert.equal(new Set(q.options).size,q.options.length);assert.ok(q.options.every(w=>members.has(w)));
   assert.equal(q.options[q.answer],member.word);assert.equal(q.prompt.split('____').length,2);
   assert.ok(q.explanation&&q.translation&&q.hint);assert.ok(!q.example.includes('____'));
   assert.notEqual(q.example,member.example);
  }
 }
});
test('public question hides grading fields and graph links exact headwords only',()=>{
 const q=publicSemanticQuestion(semanticQuestions[0]);
 assert.deepEqual(Object.keys(q),['id','groupId','prompt','hint','options']);
 assert.equal(semanticForWord('raise')[0].id,'semantic-v1-movement');assert.deepEqual(semanticForWord('raises'),[]);
});
test('latest wrong before unseen before correct',()=>{
 const items=[{id:'a'},{id:'b'},{id:'c'}];assert.deepEqual(rankSemantic(items,[{questionId:'b',correct:false},{questionId:'a',correct:true},{questionId:'b',correct:true}]).map(x=>x.id),['b','c','a']);
});

test('new categories retain teaching dimensions and existing group IDs',()=>{
 assert.deepEqual(semanticKinds,['confusable','semantic','intensity','register']);
 const intensity=semanticGroups.filter(g=>g.kind==='intensity'),register=semanticGroups.filter(g=>g.kind==='register');
 assert.equal(intensity.length,2);assert.equal(register.length,2);
 for(const g of [...intensity,...register]){
  assert.ok(g.dimension?.note&&g.dimension.label);
  assert.deepEqual(g.dimension.items.map(([word])=>word),g.members.map(m=>m.word));
 }
 assert.equal(filterSemanticQuestions('all','intensity').length,6);
 assert.equal(filterSemanticQuestions('all','register').length,6);
 assert.equal(filterSemanticQuestions('semantic-v1-requests','intensity').length,0);
 assert.equal(filterSemanticQuestions('semantic-v1-requests','register').length,3);
 assert.equal(semanticForWord('raise')[0].id,'semantic-v1-movement');
 assert.equal(semanticQuestions.find(q=>q.id==='semantic-v1-movement-1')?.expected,'raise');
});

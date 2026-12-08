import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topicUnits } from './topic-vocabulary-content';
import { gradeTopic, topicLesson } from './topic-vocabulary';

test('topic curriculum is level-specific, versioned and fully authored',()=>{
 assert.equal(topicUnits.length,6);
 assert.equal(new Set(topicUnits.map(u=>u.id)).size,6);
 for(const level of ['A2','B1','B2'])assert.equal(topicUnits.filter(u=>u.level===level).length,2);
 for(const u of topicUnits){
  assert.equal(u.items.length,4);
  assert.equal(new Set(u.items.map(i=>i.id)).size,4);
  assert.ok(u.prompt&&u.reference);
  for(const i of u.items){assert.ok(i.example&&i.translation&&i.meaning&&i.explanation);assert.equal(i.options.length,3);assert.equal(new Set(i.options).size,3);assert.ok(i.options[i.correct]);assert.ok(i.question.includes('____'))}
 }
});
test('topic questions hide answer indices and references until actual submission',()=>{
 const u=topicUnits[0],publicUnit=topicLesson('A2',u.id);
 assert.equal(publicUnit.reference,undefined);
 assert.ok(publicUnit.items.every(i=>!('correct' in i)&&!('explanation' in i)));
 assert.throws(()=>topicLesson('B1',u.id));
});
test('choice grading rejects malformed answers and measures only objective questions',()=>{
 const u=topicUnits[0],answers=u.items.map(i=>i.correct);
 assert.deepEqual(gradeTopic(u,answers),{correct:4,total:4});
 const wrong=answers.map(a=>(a+1)%3);
 assert.deepEqual(gradeTopic(u,wrong),{correct:0,total:4});
 for(const invalid of [[],[0,0,0,3],[0,0,0,.5]])assert.throws(()=>gradeTopic(u,invalid));
});

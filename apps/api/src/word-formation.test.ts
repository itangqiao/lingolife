import test from 'node:test';
import assert from 'node:assert/strict';
import {formationLessons,formationQuestion,rankFormation} from './word-formation';
test('all 15 versioned lessons generate valid and unique options with a correct derived word',()=>{
 assert.equal(formationLessons.length,15);assert.equal(new Set(formationLessons.map(x=>x.id)).size,15);
 for(const lesson of formationLessons){
  const q=formationQuestion(lesson)!;assert.ok(q,lesson.id);assert.equal(q.options.length,3);
  assert.equal(new Set(q.options).size,3);assert.equal(q.options[q.answer].toLowerCase(),lesson.derived);
  assert.equal(q.prompt.replace('____',q.options[q.answer]),lesson.example);
 }
});
test('explicit word formation cases do not use generic suffix removal',()=>{
 assert.equal(formationLessons.find(x=>x.affix==='-ness')?.derived,'happiness');
 assert.equal(formationLessons.find(x=>x.affix==='-ion / -ation')?.derived,'education');
 assert.equal(formationLessons.filter(x=>x.kind==='prefix').length,4);
});
test('recent wrong answers, unseen, and correct are ranked stably',()=>{
 const items=[{id:'a'},{id:'b'},{id:'c'}];
 assert.deepEqual(rankFormation(items,[{questionId:'b',correct:false},{questionId:'a',correct:true},{questionId:'b',correct:true}]).map(x=>x.id),['b','c','a']);
});

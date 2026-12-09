import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneticsQuestions, phoneticsKinds, publicPhoneticsQuestion, gradePhonetics } from './phonetics-content';

test('all curated questions have unique stable IDs and valid answer bounds',()=>{
  assert.equal(phoneticsQuestions.length,38);
  assert.equal(new Set(phoneticsQuestions.map(q=>q.id)).size,phoneticsQuestions.length);
  for(const kind of phoneticsKinds)assert.ok(phoneticsQuestions.filter(q=>q.kind===kind).length>=10);
  for(const q of phoneticsQuestions){
    assert.ok(q.answer>=0&&q.answer<q.options.length);
    assert.equal(new Set(q.options).size,q.options.length);
    assert.ok(q.explanation);
    if(q.kind==='minimal-pair')assert.equal(q.options[q.answer],q.word);
    assert.deepEqual(Object.keys(publicPhoneticsQuestion(q)),['id','kind','word','options']);
    assert.equal(gradePhonetics(q.id,q.answer)?.correct,true);
    assert.equal(gradePhonetics(q.id,(q.answer+1)%q.options.length)?.correct,false);
    assert.equal(gradePhonetics(q.id,q.options.length),null);
  }
  assert.equal(gradePhonetics('missing',0),null);
  assert.equal(gradePhonetics(phoneticsQuestions[0].id,0.5),null);
});

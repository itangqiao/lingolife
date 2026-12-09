import test from 'node:test';
import assert from 'node:assert/strict';
import {sentenceLessons,validateSentence,sentenceSource,publicSentenceQuestion,sentenceProgress} from './sentence-structure';
import {grammarCourses} from './grammar-path';
test('exact chunks, valid nested nonoverlapping siblings, verified story quotes and course references',()=>{
 assert.equal(sentenceLessons.length,6);assert.equal(sentenceLessons.filter(l=>sentenceSource(l)==='story-original').length,4);
 for(const l of sentenceLessons){assert.ok(validateSentence(l),l.id);assert.ok(l.courseIds.every(id=>grammarCourses.some(c=>c.id===id)));assert.equal(l.questions.length,2);
  for(const q of l.questions){assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.answer]&&q.explanation);assert.ok(!('answer' in publicSentenceQuestion(q)))}
 }
});
test('reject invalid reconstruction, parent order, overlaps and incorrect source',()=>{
 const l=sentenceLessons[0];
 assert.equal(validateSentence({...l,chunks:['wrong']}),false);
 assert.equal(validateSentence({...l,nodes:[...l.nodes,{...l.nodes[0],id:'duplicate-range'}]}),false);
 assert.equal(validateSentence({...l,nodes:[{...l.nodes[1],parent:'missing'},...l.nodes.slice(2)]}),false);
 assert.equal(validateSentence({...l,unitId:'unknown'}),false);
});
test('progress uses latest scoped evidence and preserves unseen',()=>{
 const l=sentenceLessons[0],id=l.questions[0].id;
 assert.deepEqual(sentenceProgress(l,[{questionId:id,correct:false},{questionId:id,correct:true},{questionId:'other',correct:true}]),{assessed:1,correct:0,missed:1});
});

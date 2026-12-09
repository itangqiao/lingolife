import test from 'node:test';
import assert from 'node:assert/strict';
import {grammarCourses,grammarLevels,publicGrammarQuestion,courseProgress,recommendGrammar,spiralLessonForCourse} from './grammar-path';
import {knowledgeTopics} from './error-knowledge';
test('15 versioned courses, valid questions and acyclic prerequisite order',()=>{
 assert.equal(grammarCourses.length,15);assert.equal(new Set(grammarCourses.map(c=>c.id)).size,15);
 const ids=new Set<string>();
 for(const level of grammarLevels)assert.equal(grammarCourses.filter(c=>c.level===level).length,3);
 for(const c of grammarCourses){
  assert.ok(c.requires.every(x=>ids.has(x)));ids.add(c.id);
  assert.ok(c.errorTopics.every(id=>knowledgeTopics.some(t=>t.id===id)));
  if(c.spiralUnit)assert.ok(spiralLessonForCourse(c));
  assert.equal(c.questions.length,2);
  for(const q of c.questions){assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.answer]&&q.explanation);assert.ok(!('answer' in publicGrammarQuestion(q)))}
 }
});
test('latest evidence stays question scoped; prerequisite recommendation is advisory',()=>{
 const progress=new Map(grammarCourses.map(c=>[c.id,courseProgress(c,[])]));
 assert.deepEqual(recommendGrammar('B2',progress,new Map([['can-affect',2]])),{targetId:'grammar-v1-b2-affect',recommendedId:'grammar-v1-a1-be'});
 const c=grammarCourses[0],q=c.questions[0];
 assert.deepEqual(courseProgress(c,[{questionId:q.id,correct:false},{questionId:q.id,correct:true}]).missed,1);
 assert.equal(courseProgress(c,[]).assessed,0);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {reviewStudioCandidate,readingCandidateIssues} from './studio-reading-candidate';
const paragraphs=['A quiet library can help people study. Emma visits the library after work. She reads a book and writes a short note.','The staff keep the room clean. People can book a seat online and study in a quiet place.'];
const base={format:1,mode:'reading',level:'A2',title:'A quiet place',paragraphs,vocabulary:[{text:'library',meaning:'图书馆'}],mainIdea:'A community library supports study.',questions:[
 {prompt:'What does Emma do?',options:['She studies.','She watches TV.','She takes a trip.'],answer:0,explanation:'The passage says she studies.',focus:'detail',quote:'Emma visits the library after work.'},
 {prompt:'What helps people study?',options:['A quiet place','A noisy street','A closed room'],answer:0,explanation:'A quiet place supports study.',focus:'main-idea',quote:'A quiet library can help people study.'}
],lab:{zh:'安静的学习空间',theme:'生活与社区',source:'LingoLife 原创教学文章 · A2'}};
test('API candidate parser preserves valid reading-lab metadata and evidence',()=>{
 const result=reviewStudioCandidate(JSON.stringify(base),'reading','A2');
 assert.deepEqual(result.issues,[]);assert.deepEqual(result.candidate,base);assert.deepEqual(readingCandidateIssues(result.candidate!),[]);
});
test('API candidate parser rejects missing focus, evidence, non-three-option questions and evidence outside the passage',()=>{
 const cases=[
  {...base,questions:[{...base.questions[0],focus:'unknown'},base.questions[1]]},
  {...base,questions:[{...base.questions[0],quote:''},base.questions[1]]},
  {...base,questions:[{...base.questions[0],options:['One','Two']},base.questions[1]]},
  {...base,questions:[{...base.questions[0],quote:'This evidence does not exist.'},base.questions[1]]},
  {...base,lab:{...base.lab,source:''}}
 ];
 for(const value of cases){const result=reviewStudioCandidate(JSON.stringify(value),'reading','A2');assert.equal(result.candidate,null);assert.ok(result.issues.length)}
});
test('ordinary reading candidates retain the legacy schema and do not enter the training extension',()=>{
 const ordinary={...base};delete (ordinary as Partial<typeof base>).lab;
 const result=reviewStudioCandidate(JSON.stringify(ordinary),'reading','A2');
 assert.ok(result.candidate);assert.equal(result.candidate!.lab,undefined);assert.deepEqual(readingCandidateIssues(result.candidate!),[]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStudioCandidate,readingCandidateIssues,readingQuestionFocuses} from '../src/studio-candidate.ts';
const paragraphs=['A quiet library can help people study. Emma visits the library after work. She reads a book and writes a short note.','The staff keep the room clean. People can book a seat online and study in a quiet place.'];
const base={format:1,mode:'reading',level:'A2',title:'A quiet place',paragraphs,vocabulary:[{text:'library',meaning:'图书馆'}],mainIdea:'A community library supports study.',questions:[
 {prompt:'What does Emma do?',options:['She studies.','She watches TV.','She takes a trip.'],answer:0,explanation:'The passage says she studies.',focus:'detail',quote:'Emma visits the library after work.'},
 {prompt:'What helps people study?',options:['A quiet place','A noisy street','A closed room'],answer:0,explanation:'A quiet place supports study.',focus:'main-idea',quote:'A quiet library can help people study.'}
],lab:{zh:'安静的学习空间',theme:'生活与社区',source:'LingoLife 原创教学文章 · A2'}};
test('web candidate parser preserves valid reading-lab metadata and evidence',()=>{
 const result=reviewStudioCandidate(JSON.stringify(base),'reading','A2');
 assert.deepEqual(result.issues,[]);assert.deepEqual(result.candidate,base);assert.deepEqual(readingCandidateIssues(result.candidate!),[]);
 assert.deepEqual(readingQuestionFocuses,['detail','sequence','purpose','main-idea','cause','thesis','evidence','concession','counterargument','inference','implication']);
});
test('web candidate parser rejects incomplete lab extension and keeps ordinary candidates compatible',()=>{
 const invalid={...base,questions:[{...base.questions[0],quote:'No matching quote in body.'},base.questions[1]]};
 assert.equal(reviewStudioCandidate(JSON.stringify(invalid),'reading','A2').candidate,null);
 const ordinary={...base};delete (ordinary as Partial<typeof base>).lab;
 const result=reviewStudioCandidate(JSON.stringify(ordinary),'reading','A2');
 assert.ok(result.candidate);assert.equal(result.candidate!.lab,undefined);
});

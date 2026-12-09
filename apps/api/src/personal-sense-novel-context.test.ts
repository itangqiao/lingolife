import test from 'node:test';
import assert from 'node:assert/strict';
import { novelContextEvidence, makeNovelContextQuiz, contextSiblings, type ContextSense } from './personal-sense-quiz';
const book:ContextSense={id:'s',wordId:'w',part:'n.',meaning:'书籍',example:'Read a book.',word:{text:'book'},fingerprint:'f',examples:[{id:'b',text:'Buy a book.',senseFingerprint:'f'},{id:'c',text:'Open a book.',senseFingerprint:'f'}]};
const reserve:ContextSense={...book,id:'v',part:'v.',meaning:'预订',example:'Book a room.',fingerprint:'v',examples:[]};
const siblings=contextSiblings([book,reserve]);
const prior={senseId:'s',example:book.example,part:book.part,meaning:book.meaning,kind:'meaning',correct:true,answeredAt:new Date()};
test('new-context questions require prior meaning or recall evidence and exclude all issued contexts',()=>{
 assert.equal(makeNovelContextQuiz(book,siblings,novelContextEvidence([],[])),null);
 const e=novelContextEvidence([prior,{...prior,example:' buy  a book. ',correct:null,answeredAt:null}],[]);
 assert.equal(makeNovelContextQuiz(book,siblings,e)?.exampleId,'c');
 assert.equal(makeNovelContextQuiz(book,siblings,novelContextEvidence([prior,{...prior,example:'Buy a book.'},{...prior,example:'Open a book.'}],[])),null);
});
test('wrong answers, blank answers and stale definitions do not qualify by themselves',()=>{
 for(const row of [{...prior,correct:false},{...prior,kind:'blank'},{...prior,meaning:'旧释义'}])assert.equal(makeNovelContextQuiz(book,siblings,novelContextEvidence([row],[])),null);
 const review={senseId:'s',example:book.example,part:book.part,meaning:book.meaning,rating:3};
 assert.equal(makeNovelContextQuiz(book,siblings,novelContextEvidence([],[review]))?.exampleId,'b');
 assert.equal(makeNovelContextQuiz(book,siblings,novelContextEvidence([],[{...review,rating:2}])),null);
});

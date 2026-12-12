import test from 'node:test';
import assert from 'node:assert/strict';
import { quizContexts, contextSiblings, contextHistory, makeContextQuiz, type ContextSense } from './personal-sense-quiz';
const book:ContextSense={id:'s',wordId:'w',part:'n.',meaning:'书籍',example:'Read a book.',word:{text:'book'},fingerprint:'f',examples:[{id:'a',text:'Read a book.',senseFingerprint:'f'},{id:'b',text:'I bought a book.',senseFingerprint:'f'},{id:'c',text:'Open the book.',senseFingerprint:'f'},{id:'old',text:'Book a room.',senseFingerprint:'old'}]};
test('context selection ignores stale fingerprints and deduplicates the primary',()=>{
 assert.deepEqual(quizContexts(book),[{example:'Read a book.',exampleId:null},{example:'I bought a book.',exampleId:'b'},{example:'Open the book.',exampleId:'c'}]);
});
test('new contexts are preferred, then the least recently answered in the same kind',()=>{
 const siblings=contextSiblings([book]);
 const recent=[{senseId:'s',kind:'blank',example:'Read a book.'},{senseId:'s',kind:'blank',example:'I bought a book.'}];
 assert.equal(makeContextQuiz(book,siblings,'blank',contextHistory(recent))?.exampleId,'c');
 assert.equal(makeContextQuiz(book,siblings,'meaning',contextHistory(recent)),null);
 assert.equal(makeContextQuiz(book,siblings,'blank',contextHistory([...recent,{senseId:'s',kind:'blank',example:'Open the book.'}]))?.exampleId,'c');
});
test('shared context across different meanings is rejected for meaning questions',()=>{
 const other:ContextSense={...book,id:'v',meaning:'预订',part:'v.',fingerprint:'v',example:'Book a room.',examples:[{id:'x',text:'I bought a book.',senseFingerprint:'v'}]};
 const siblings=contextSiblings([book,other]);
 const recent=[{senseId:'s',kind:'meaning',example:book.example},{senseId:'s',kind:'meaning',example:'Open the book.'}];
 assert.equal(makeContextQuiz(book,siblings,'meaning',contextHistory(recent))?.exampleId,'c');
});
test('eligible auxiliary can generate a question when the primary is absent or invalid',()=>{
 const s={...book,example:'Read books.'};
 assert.equal(makeContextQuiz(s,contextSiblings([s]),'blank')?.exampleId,'a');
});

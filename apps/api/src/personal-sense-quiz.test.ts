import test from 'node:test';
import assert from 'node:assert/strict';
import { maskHeadword, makeQuiz, type QuizSense } from './personal-sense-quiz';
const book:QuizSense={id:'1',wordId:'w',part:'n.',meaning:'书籍',example:'Read a book.',word:{text:'book'}};
const reserve:QuizSense={...book,id:'2',part:'v.',meaning:'预订',example:'Book a room.'};
test('cloze masks precisely one whole headword, case insensitively',()=>{
 assert.equal(maskHeadword('Book a room.','book'),'_____ a room.');
 assert.equal(maskHeadword('I have books.','book'),null);
 assert.equal(maskHeadword('Book the book.','book'),null);
 assert.equal(maskHeadword('A notebook.','book'),null);
 assert.equal(maskHeadword('Take care of it.','take care'),'_____ of it.');
 assert.equal(maskHeadword('C++ is a language.','C++'),'_____ is a language.');
});
test('meaning options come only from distinct senses of the same word',()=>{
 const q=makeQuiz(book,[book,reserve,{...reserve,id:'3',wordId:'other',meaning:'无关'}],'meaning');
 assert.ok(q);
 assert.deepEqual(new Set(q.options),new Set(['书籍','预订']));
 assert.equal(q.answer,'书籍');
 assert.equal(makeQuiz(book,[book],'meaning'),null);
 assert.equal(makeQuiz(book,[book,reserve,{...reserve,id:'4',example:book.example}],'meaning'),null);
 assert.equal(makeQuiz({...book,example:'Read some books.'},[book,reserve],'blank'),null);
 assert.equal(makeQuiz(reserve,[book,reserve],'blank')?.prompt,'_____ a room.');
});

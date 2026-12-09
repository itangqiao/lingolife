import test from 'node:test';
import assert from 'node:assert/strict';
import {quickQuestions,publicQuickQuestion,rankQuickQuestions,quickStats} from './quick-core-reading';
test('eight distinct editorial questions with three options, balanced levels and hidden feedback',()=>{
 assert.equal(quickQuestions.length,8);assert.equal(new Set(quickQuestions.map(q=>q.id)).size,8);
 for(const level of ['A2','B1','B2','C1'])assert.equal(quickQuestions.filter(q=>q.level===level).length,2);
 for(const q of quickQuestions){assert.equal(new Set(q.options).size,3);assert.ok(q.options[q.answer]);assert.ok(q.translation&&q.explanation);const p=publicQuickQuestion(q);assert.ok(!('answer' in p)&&!('explanation' in p)&&!('translation' in p))}
});
test('latest wrong precedes unseen and correct; time summary uses correct timed attempts only',()=>{
 const items=['a','b','c'].map(id=>({id}));
 assert.deepEqual(rankQuickQuestions(items,[{questionId:'c',correct:false},{questionId:'a',correct:true},{questionId:'c',correct:true}]).map(x=>x.id),['c','b','a']);
 assert.deepEqual(quickStats([{correct:true,durationMs:1000},{correct:false,durationMs:100},{correct:true,durationMs:3000},{correct:true,durationMs:null}]),{attempts:4,correct:3,timedCorrect:2,medianCorrectMs:2000});
 assert.equal(quickStats([]).medianCorrectMs,null);
});

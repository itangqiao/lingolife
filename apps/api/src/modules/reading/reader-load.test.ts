import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readerBudget,scanReaderLevels,summarizeReaderLoad} from './reader-load';
const budget=readerBudget(15,'balanced');
const fixture={total:100,recognized:92,newTokens:4,inferredRecognized:0,inferredNew:0,unrecorded:4,unassessed:0,conflicting:0};
const lex={atOrBelow:90,above:1,mixed:2,unlisted:7};
test('load modes and previous chapter adaptation',()=>{
 assert.equal(readerBudget(15,'comfortable').targetLimit,10);
 assert.equal(readerBudget(15,'intensive').targetLimit,19);
 assert.equal(readerBudget(15,'balanced','high-load').targetLimit,11);
 assert.equal(readerBudget(15,'balanced','limited-evidence').targetLimit,15);
});
test('unknown records and inferred words remain distinct from confirmed-new burden',()=>{
 assert.equal(summarizeReaderLoad(fixture,lex,budget).status,'within-budget');
 assert.equal(summarizeReaderLoad({...fixture,recognized:60,unrecorded:36},lex,budget).status,'limited-evidence');
 assert.equal(summarizeReaderLoad({...fixture,recognized:90,newTokens:6},lex,budget).status,'high-load');
 assert.equal(summarizeReaderLoad({...fixture,recognized:91,newTokens:5},lex,budget).status,'within-budget');
 assert.equal(summarizeReaderLoad(fixture,{...lex,above:3,atOrBelow:88},budget).status,'high-load');
});
test('lexical reference uses exact token counts and preserves conflicting levels',()=>{
 const rows=new Map([['easy',new Set(['A1'])],['hard',new Set(['C1'])],['mixed',new Set(['B1','C1'])]]);
 assert.deepEqual(scanReaderLevels(['easy','hard','mixed','unknown','easy'].map(text=>({text})),rows,'B1'),{atOrBelow:2,above:1,mixed:1,unlisted:1});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCorpus,storyParagraphs,accessibleStory,type CorpusMaterial} from './personal-corpus-rules';
const doc=(id:string,paragraphs:string[]):CorpusMaterial=>({id,title:id,level:null,kind:'document',paragraphs});
test('same exact matching rules; different target count outranks repetitions',()=>{
 const r=matchCorpus([doc('a',['acquire acquire acquire']),doc('b',['Acquire a skill. Take part.']),doc('c',['acquired'])],['acquire','take part']);
 assert.equal(r.total,2);assert.deepEqual(r.items.map(x=>x.id),['b','a']);assert.deepEqual(r.items[0].hits,[{term:'acquire',count:1},{term:'take part',count:1}]);
});
test('caps output without hiding count; empty query has no results',()=>{
 const docs=Array.from({length:25},(_,i)=>doc(String(i),['acquire']));
 assert.equal(matchCorpus(docs,['acquire']).total,25);assert.equal(matchCorpus(docs,['acquire']).items.length,20);assert.equal(matchCorpus(docs,[]).total,0);
});
test('only actual scene paragraphs are searchable, not questions or metadata',()=>{
 assert.deepEqual(storyParagraphs({scenes:[{paragraphs:['a',1,'b']},{caption:'secret'},{paragraphs:['c']}],question:'secret'}),['a','b','c']);
 assert.deepEqual(storyParagraphs(null),[]);
});
test('ready and previously completed chapters preserve actual pinned versions; locked excluded',()=>{
 const chapters=[0,1,2,3].map(i=>({id:'b'+i,level:'B1',chapterIndex:i}));
 const r=accessibleStory(chapters,[{level:'B1',chapterIndex:0,revisionId:'old'},{level:'B1',chapterIndex:1,revisionId:null}]);
 assert.deepEqual(r.map(x=>[x.chapter.id,x.pinned]),[['b0','old'],['b1','b1:v1'],['b2',null]]);
});

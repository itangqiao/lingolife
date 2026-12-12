import test from 'node:test';
import assert from 'node:assert/strict';
import {matchCorpus,storyParagraphs,accessibleStory,candidateWords,selectCorpusCandidates,type CorpusMaterial} from './personal-corpus-rules';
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

test('candidate words use one required ASCII segment per target and deduplicate',()=>{
 assert.deepEqual(candidateWords(['acquire','take part',"don't",'co-operate','take care']),['acquire','take','don','co']);
});
test('bounded verification includes long documents and never scans a partial document',()=>{
 const rows=[{id:'long',bytes:800000},{id:'huge',bytes:2000000},{id:'small',bytes:10}];
 const r=selectCorpusCandidates(rows,1000000);
 assert.deepEqual(r.selected.map(x=>x.id),['long','small']);assert.equal(r.bytes,800010);assert.equal(r.skipped,1);
});

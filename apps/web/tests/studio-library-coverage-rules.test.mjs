import test from 'node:test';
import assert from 'node:assert/strict';
import {measureLibraryCoverage,coverageSummary,prioritizeCoverageGaps} from '../src/features/studio/catalog/model/studio-library-coverage-rules.ts';
const word=(id,text,extra={})=>({id,text,meaning:'释义',mastery:'NEW',...extra});
const words=[word('a','apply'),word('b','take part'),word('c','part'),word('d','unseen'),word('e','C++'),word('f','later',{mastery:'PASSIVE'})];
const doc=(assetId,documentId,paragraphs,vocabulary=[])=>({assetId,documentId,paragraphs,vocabulary:vocabulary.map(text=>({text}))});
test('exact phrases and same-version listed evidence; revisions deduplicate',()=>{
 const docs=[doc('a','1',['Apply. Take part. application; re-apply.'],['apply']),doc('a','2',['Take, part.'],['take part']),doc('b','3',['take','part; later.'],['take part']),doc('c','4',['Take part.'],['take part'])];
 const m=measureLibraryCoverage(words,docs,[]);
 assert.deepEqual(m.get('a'),{bodyAssets:1,listedAssets:1,generated:false,matchable:true});assert.equal(m.get('b').bodyAssets,2);assert.equal(m.get('b').listedAssets,1);assert.equal(m.get('c').bodyAssets,3);assert.equal(m.get('e').matchable,false);
 assert.deepEqual(coverageSummary(words,m),{total:6,matchable:5,unsupported:1,body:4,listed:2,generated:0,uncovered:1,recognized:1,missingMeaning:0,bodyRate:80});
});
test('candidate coverage needs valid report and matching target; stable gap priority',()=>{
 const gen=(id,text,listed=true,valid=true)=>({targets:[{id,text}],coverage:{valid,rows:[{id,text,count:1,listed}]}});
 const m=measureLibraryCoverage(words,[doc('a','1',['apply'])],[gen('d','unseen'),gen('b','take part',false),gen('c','part',true,false),gen('f','wrong')]);
 assert.equal(m.get('d').generated,true);assert.equal(m.get('b').generated,false);assert.equal(m.get('f').generated,false);
 assert.deepEqual(prioritizeCoverageGaps(words,m).map(w=>w.id),['b','c','f','d','a','e']);
 assert.equal(coverageSummary([],m).bodyRate,null);
});

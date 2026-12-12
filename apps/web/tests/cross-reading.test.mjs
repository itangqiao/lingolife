import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateReadingCandidates,combinedProjection,crossReadingImportWords} from '../src/features/reading/model/cross-reading.ts';
const candidate=(token,count,rank=null,extra={})=>({token,count,rank,context:'example '+token,known:false,ready:false,cooling:false,word:null,reference:null,...extra});
const doc=(id,digest,candidates)=>({documentId:id,name:id,digest,coverage:{tokens:100,exactKnown:50,mappedKnown:10},candidates});
test('distinct articles outrank one-off frequency and identical texts are deduplicated',()=>{
 const a=doc('a','hash-a',[candidate('rare',25),candidate('shared',3)]);
 const b=doc('b','hash-b',[candidate('shared',2),candidate('second',4)]);
 const result=aggregateReadingCandidates([a,b,{...a,documentId:'copy'}]);
 assert.equal(result.documents,2);
 assert.equal(result.duplicates,1);
 assert.equal(result.tokens,200);
 assert.equal(result.baseline,120);
 assert.deepEqual(result.ranked.map(r=>[r.token,r.documentCount,r.count]),[['shared',2,5],['rare',1,25],['second',1,4]]);
 assert.equal(result.ranked[0].contexts.length,2);
});
test('known and zero-count rows excluded; duplicate candidates within article counted once',()=>{
 const r=aggregateReadingCandidates([doc('a','a',[candidate('word',2,10,{word:{id:'w',mastery:'NEW',meaning:'释义'},ready:true}),candidate('word',9),candidate('known',5,null,{known:true}),candidate('zero',0)])]);
 assert.equal(r.ranked.length,1);
 assert.equal(r.ranked[0].count,2);
 assert.equal(r.ranked[0].meaning,'释义');
 assert.equal(r.ranked[0].ready,true);
 assert.equal(r.ranked[0].recorded,true);
});
test('frequency rank breaks ties; combined projection is bounded and deduplicated',()=>{
 const r=aggregateReadingCandidates([doc('a','a',[candidate('b',5,2),candidate('a',5,3),candidate('c',5)])]);
 assert.deepEqual(r.ranked.map(x=>x.token),['b','a','c']);
 assert.equal(combinedProjection(100,60,[r.ranked[0],r.ranked[0]]),65);
 assert.equal(combinedProjection(100,98,[r.ranked[0]]),100);
 assert.equal(combinedProjection(0,0,[]),null);
});

test('reuse original spellings instead of creating blank apostrophe or width variants',()=>{
 assert.deepEqual(crossReadingImportWords(["don't","don't","apple","new"],[{text:"don’t"},{text:"Ａpple"}]),[{text:"don’t"},{text:"Ａpple"},{text:"new"}]);
});
test('prefer an exact match and reject ambiguous nonexact candidates',()=>{
 assert.deepEqual(crossReadingImportWords(["don't"],[{text:"don't"},{text:"don’t"}]),[{text:"don't"}]);
 assert.throws(()=>crossReadingImportWords(["don't"],[{text:"Don’t"},{text:"Don‘t"}]),/多个已有词条/);
});

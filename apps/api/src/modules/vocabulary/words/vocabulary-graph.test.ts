import test from 'node:test';
import assert from 'node:assert/strict';
import {currentGraphCollocations,relationEvidence,bounded} from './vocabulary-graph';
import {reviewFingerprint,type ReviewWord} from '../../practice/formation-review';
const sense={id:'s',fingerprint:'v2',archivedAt:null};
test('only active collocations on the current sense revision survive',()=>{
 const row={senseId:'s',senseFingerprint:'v2',archivedAt:null};
 assert.deepEqual(currentGraphCollocations(sense,[row,{...row,senseFingerprint:'v1'},{...row,archivedAt:new Date()},{...row,senseId:'other'}]),[row]);
 assert.deepEqual(currentGraphCollocations({...sense,archivedAt:new Date()},[row]),[]);
});
test('reviewed edges are distinguished from stale or excluded evidence',()=>{
 const word=(text:string):ReviewWord=>({id:text,text,normalized:text,part:'v.',meaning:'释义',mastery:'NEW',example:''});
 const base=word('work'),derived=word('rework'),pair={lessonId:'formation-v1-re',base:'work',derived:'rework'};
 const relation={...pair,status:'accepted',baseWordId:base.id,derivedWordId:derived.id,fingerprint:reviewFingerprint(pair,base,derived)};
 assert.equal(relationEvidence(relation,base,derived),'accepted');
 assert.equal(relationEvidence(relation,{...base,mastery:'ACTIVE'},derived),'accepted');
 assert.equal(relationEvidence(relation,{...base,meaning:'changed'},derived),'stale');
 assert.equal(relationEvidence(relation,base,undefined),'stale');
 assert.equal(relationEvidence({...relation,status:'rejected'},base,derived),'excluded');
});
test('bounded display keeps accurate omitted counts',()=>{
 assert.deepEqual(bounded([1,2,3],2),{items:[1,2],more:1});
 assert.deepEqual(bounded([1],2),{items:[1],more:0});
});

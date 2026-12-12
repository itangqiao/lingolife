import test from 'node:test';
import assert from 'node:assert/strict';
import {relationKey,reviewFingerprint,reviewEligibility,reviewedMember,exactPart,type ReviewWord} from './formation-review';
const word=(text:string,part:string,meaning='释义',example=''):ReviewWord=>({id:text,text,normalized:text,part,meaning,mastery:'NEW',example});
const pair={lessonId:'formation-v1-re',base:'work',derived:'rework'};
test('strict part and meaning checks without guessing polysemy',()=>{
 const base=word('work','v.'),derived=word('rework','verb');
 assert.equal(reviewEligibility(pair,base,derived),'');
 assert.ok(reviewEligibility(pair,{...base,part:'n.; v.'},derived));
 assert.ok(reviewEligibility(pair,base,{...derived,meaning:''}));
 assert.equal(exactPart('adj.'),'adjective');
 assert.ok(reviewEligibility({...pair,base:'ork'},word('ork','verb'),derived));
});
test('fingerprint detects learning material edits but not mastery changes',()=>{
 const base=word('work','v.'),derived=word('rework','v.');
 assert.equal(reviewFingerprint(pair,base,derived),reviewFingerprint(pair,{...base,mastery:'ACTIVE'},derived));
 assert.notEqual(reviewFingerprint(pair,base,derived),reviewFingerprint(pair,{...base,meaning:'新释义'},derived));
 assert.notEqual(relationKey(pair),relationKey({...pair,derived:'reworking'}));
});
test('missing or unmatched examples stay blank; no fabricated content',()=>{
 assert.equal(reviewedMember(word('work','v.','工作','I work here.')).example,'I work here.');
 assert.equal(reviewedMember(word('work','v.','工作','I worked here.')).example,'');
 assert.equal(reviewedMember(word('work','v.')).source,'manual');
});

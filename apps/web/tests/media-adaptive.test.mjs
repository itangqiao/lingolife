import test from 'node:test';
import assert from 'node:assert/strict';
import {assessMediaCues} from '../src/features/training/model/media-adaptive.ts';
const word=(id,text,mastery='PASSIVE',meaning='释义',bankIds=['exam'])=>({id,text,mastery,meaning,bankIds});
const cue=(id,text,start=0,end=5)=>({id,text,start,end});
const options={minimumCoverage:.8,maxChallenge:2,targetBankId:'exam',mediaDuration:60};
const familiar=['we','can','meet','after','lunch','today'].map(t=>word(t,t));
test('five known of six tokens yields i+1 candidate; unknown is explicitly untracked',()=>{
 const [r]=assessMediaCues([cue('a','We can meet after lunch tomorrow')],familiar,options,new Map());
 assert.equal(r.band,'fit');assert.equal(r.familiar,5);assert.equal(r.untracked,1);assert.equal(r.trackedChallenge,0);assert.equal(r.challengeCount,1);
});
test('new entries and missing definitions are tracked challenge, ambiguity conservative',()=>{
 const words=[...familiar,word('today2','TODAY','NEW'),word('tomorrow','tomorrow','ACTIVE','')];
 const [r]=assessMediaCues([cue('a','We can meet after today tomorrow')],words,options,new Map());
 assert.equal(r.familiar,4);assert.equal(r.trackedChallenge,2);assert.equal(r.untracked,0);assert.equal(r.band,'stretch');
});
test('multiword matches never inflate token coverage; target scope independent of global familiarity',()=>{
 const [r]=assessMediaCues([cue('a','We can meet after lunch tomorrow')],[...familiar.map(w=>({...w,bankIds:['other']})),word('phrase','meet after','LEARNING')],options,new Map());
 assert.equal(r.familiar,5);assert.equal(r.targetHits,1);assert.equal(r.learningTargets,1);
});
test('prioritize last-session errors within band, stable index, reject unusable segments',()=>{
 const rows=assessMediaCues([cue('a','We can meet after lunch tomorrow'),cue('b','We can meet after lunch tomorrow'),cue('c','we can'),cue('d','We can meet after lunch tomorrow',59,61)],familiar,options,new Map([['a',0],['b',.25]]));
 assert.deepEqual(rows.map(r=>r.id),['b','a','c','d']);
 assert.equal(rows[2].band,'insufficient');assert.equal(rows[3].playable,false);
});
test('repeated unknown tokens count positions and distinct challenge separately; zero challenge reviews',()=>{
 const rows=assessMediaCues([cue('a','we can meet after lunch today'),cue('b','we can meet after lunch tomorrow tomorrow')],familiar,{...options,minimumCoverage:.7},new Map());
 const b=rows.find(r=>r.id==='b');assert.equal(b.untracked,2);assert.equal(b.challengeCount,1);assert.equal(b.band,'fit');
 assert.equal(rows.find(r=>r.id==='a').band,'review');
});

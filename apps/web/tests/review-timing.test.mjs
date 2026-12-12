import test from 'node:test';
import assert from 'node:assert/strict';
import {REVIEW_TIMING_PREFIX,reviewTimingSample,reviewPace,readReviewTiming,saveReviewTiming,captureReviewSubmission} from '../src/shared/learning/timing/review-timing.ts';
const now=Date.parse('2026-12-10T09:00:00Z');
const sample=(i,ms=20000,ago=1000,wordId='w'+i)=>({id:'12345678-1234-1234-1234-'+String(i).padStart(12,'0'),wordId,createdAt:new Date(now-ago).toISOString(),milliseconds:ms,correct:i%2===0});
test('pace uses recent distinct words, rejects short invalid future samples and does not inflate retries',()=>{
 const rows=Array.from({length:10},(_,i)=>sample(i,20000+i*1000));
 const r=reviewPace([...rows,sample(99,1000,2000,'w0'),sample(98,60000,-1000),sample(97,0),sample(96,60000,8*86400000)],now);
 assert.equal(r.samples,10);assert.equal(r.measured,true);assert.equal(r.seconds,33);
 assert.equal(reviewPace(rows.slice(0,9),now).seconds,30);
 assert.equal(reviewPace(Array.from({length:10},(_,i)=>sample(i,1000)),now).measured,false);
});
test('invalid samples and other storage namespaces are excluded; first saved sample remains immutable',()=>{
 const entries=new Map(),storage={get length(){return entries.size},key:i=>[...entries.keys()][i]??null,getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
 const a=sample(1);assert.ok(saveReviewTiming(storage,a));assert.equal(saveReviewTiming(storage,{...a,milliseconds:50000}),false);
 assert.equal(reviewTimingSample({...a,createdAt:'bad'}),null);assert.equal(reviewTimingSample({...a,milliseconds:999}),null);
 entries.set('lingolife.breadth.timing.v1:'+a.id,JSON.stringify(a));
 entries.set(REVIEW_TIMING_PREFIX+'bad','bad');
 const old=sample(2,20000,32*86400000);assert.ok(saveReviewTiming(storage,old));
 const future=sample(3,20000,-1000);assert.ok(saveReviewTiming(storage,future));
 assert.deepEqual(readReviewTiming(storage,now,true),[a]);
 assert.ok(entries.has('lingolife.breadth.timing.v1:'+a.id));assert.ok(entries.has(REVIEW_TIMING_PREFIX+future.id));assert.equal(entries.has(REVIEW_TIMING_PREFIX+old.id),false);
});

test('retry preserves first answer, identity and timing even if response was lost',()=>{
 let calls=0;const take=()=>{calls++;return 12000};const clock=()=>new Date(now).toISOString();const original=sample(1);
 const first=captureReviewSubmission(null,original.id,original.wordId,false,take,clock);
 const retry=captureReviewSubmission(first,original.id,original.wordId,true,take,()=>new Date(now+60000).toISOString());
 assert.equal(retry,first);assert.equal(retry.correct,false);assert.equal(retry.milliseconds,12000);assert.equal(calls,1);
 const next=captureReviewSubmission(retry,sample(2).id,'w2',true,take,clock);assert.equal(next.correct,true);assert.equal(calls,2);
});

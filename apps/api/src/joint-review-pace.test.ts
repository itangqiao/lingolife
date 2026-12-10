import test from 'node:test';
import assert from 'node:assert/strict';
import {jointReviewPace} from './joint-review-pace';
test('review pace uses conservative quartile with minimum sample and time thresholds',()=>{
 assert.deepEqual(jointReviewPace({samples:10,milliseconds:200000,correct:7,p75:25000}),{seconds:30,measured:true,samples:10,minutes:3.3,accuracy:70});
 assert.equal(jointReviewPace({samples:10,milliseconds:200000,correct:10,p75:40000}).seconds,48);
 assert.equal(jointReviewPace({samples:9,milliseconds:200000,correct:9,p75:40000}).measured,false);
 assert.equal(jointReviewPace({samples:10,milliseconds:119999,correct:10,p75:10000}).seconds,30);
 assert.equal(jointReviewPace({samples:20,milliseconds:120000,correct:20,p75:5000}).seconds,10);
 assert.equal(jointReviewPace({samples:10,milliseconds:36000000,correct:0,p75:3600000}).seconds,4320);
 assert.deepEqual(jointReviewPace({samples:0,milliseconds:0,correct:0,p75:null}),{seconds:30,measured:false,samples:0,minutes:0,accuracy:null});
});

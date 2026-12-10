import test from 'node:test';
import assert from 'node:assert/strict';
import {jointReviewPolicy} from './joint-review-budget';
const days=(tested:number,correct:number)=>Array.from({length:3},()=>({tested,correct}));
test('requires three active complete days and thirty observations',()=>{
 assert.equal(jointReviewPolicy(days(9,9)).goal,20);
 assert.equal(jointReviewPolicy(days(20,20).slice(0,2)).mode,'baseline');
 assert.equal(jointReviewPolicy([]).rate,null);
});
test('uses first recall rate to cap a median-based sustainable quota',()=>{
 assert.deepEqual(jointReviewPolicy(days(25,10)),{goal:15,mode:'focus',activeDays:3,tested:75,correct:30,rate:40,median:25});
 assert.equal(jointReviewPolicy(days(25,15)).goal,20);
 assert.equal(jointReviewPolicy(days(20,17)).mode,'steady');
 assert.equal(jointReviewPolicy(days(40,40)).goal,30);
 assert.equal(jointReviewPolicy(days(10,10)).goal,10);
});
test('outlier workload does not inflate median and invalid evidence is ignored',()=>{
 const p=jointReviewPolicy([{tested:10,correct:10},{tested:12,correct:12},{tested:100,correct:100},{tested:5,correct:6}]);
 assert.equal(p.activeDays,3);assert.equal(p.median,12);assert.equal(p.goal,10);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyReview} from '../src/features/home/model/weekly-review.ts';
const plan={date:'2026-12-10',budget:50,left:30,reviewTarget:10,newTarget:20,due:10,fresh:100,missing:3,adaptive:true,priorDays:5};
const activity=Array.from({length:15},(_,i)=>{const date=new Date(Date.UTC(2026,11,10-i)).toISOString().slice(0,10);return {date,words:i===0?1000:i<=7?20:10,promoted:i===0?1000:i<=7?5:2,later:1,known:2,actions:30}});
test('two complete weeks exclude today and retain distinct day-based counts',()=>{
 const r=weeklyReview(plan,activity,[],[]);
 assert.equal(r.recent.start,'2026-12-03');assert.equal(r.recent.end,'2026-12-09');
 assert.equal(r.previous.start,'2026-11-26');assert.equal(r.previous.end,'2026-12-02');
 assert.equal(r.recent.wordDays,140);assert.equal(r.previous.wordDays,70);assert.deepEqual(r.change,{words:70,promoted:21,activeDays:0});
 assert.deepEqual(r.priorities.map(p=>p.kind),['batch','fill','reading']);assert.deepEqual(r.priorities[0],{kind:'batch',count:30,due:10,fresh:20});
});
test('incomplete activity and absent reading or timing remain unknown',()=>{
 const r=weeklyReview(plan,activity.slice(0,4),null,null);
 assert.equal(r.recent.observedDays,3);assert.equal(r.recent.wordDays,null);assert.equal(r.change,null);assert.equal(r.recent.readingAttempts,null);assert.equal(r.recent.timing,null);assert.equal(r.time,null);
});
test('timing uses Beijing day boundary and deduplication; only adequate samples estimate time',()=>{
 const timing=Array.from({length:10},(_,i)=>({id:String(i),createdAt:'2026-12-09T15:59:00Z',milliseconds:12000}));
 const r=weeklyReview(plan,activity,[],[...timing,timing[0],{id:'today',createdAt:'2026-12-09T16:00:00Z',milliseconds:60000}]);
 assert.deepEqual(r.recent.timing,{samples:10,minutes:2,secondsPerAction:12});assert.deepEqual(r.time,{minutes:13,batches:1});
 assert.equal(weeklyReview(plan,activity,[],timing.slice(0,9)).time,null);
});
test('reading attempts remain separated by level and low activity suggests cadence',()=>{
 const inactive=activity.map(a=>({...a,words:0,promoted:0,actions:0}));
 const r=weeklyReview({...plan,reviewTarget:0,newTarget:0,missing:0},inactive,[{date:'2026-12-03',level:'A2',attempts:2},{date:'2026-12-09',level:'B1',attempts:1},{date:plan.date,level:'B2',attempts:9}],[]);
 assert.deepEqual(r.recent.reading,[{level:'A2',attempts:2},{level:'B1',attempts:1}]);assert.equal(r.recent.readingAttempts,3);assert.deepEqual(r.priorities,[{kind:'cadence'}]);
});

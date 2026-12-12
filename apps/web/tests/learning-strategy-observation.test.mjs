import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeObservation,compareObservation} from '../src/features/learning/model/learning-strategy-observation.ts';
const marker={date:'2026-12-10',label:'增加复习'};
const rows=Array.from({length:15},(_,i)=>({date:new Date(Date.UTC(2026,11,3+i)).toISOString().slice(0,10),processed:i===7?999:10,promoted:i===7?999:i<7?4:5,reviewed:4,correct:i<7?2:3}));
test('strict marker validation',()=>{
 assert.deepEqual(decodeObservation(JSON.stringify({version:1,...marker})),marker);
 assert.equal(decodeObservation('{"version":1,"date":"2026-02-30","label":"a"}'),null);
 assert.equal(decodeObservation('{"version":1,"date":"2026-12-10","label":" "}'),null);
});
test('equal complete windows exclude adjustment day and use weighted recall',()=>{
 const r=compareObservation(rows,marker);
 assert.equal(r.state,'complete');assert.equal(r.baseline.promoted,28);assert.equal(r.followup.promoted,35);
 assert.equal(r.baseline.recallRate,50);assert.equal(r.followup.recallRate,75);assert.equal(r.recallComparable,true);assert.equal(r.activityComparable,true);
 assert.equal(r.beforeStart,'2026-12-03');assert.equal(r.afterEnd,'2026-12-17');
});
test('partial follow-up never produces comparison; missing baseline is unavailable',()=>{
 assert.equal(compareObservation(rows.slice(0,10),marker).state,'waiting');
 assert.equal(compareObservation(rows.slice(0,10),marker).observedDays,2);
 assert.equal(compareObservation(rows.slice(1),marker).state,'unavailable');
});
test('missing recall and sparse activity remain unknown or insufficient',()=>{
 const blank=rows.map(r=>({...r,reviewed:0,correct:0,processed:0,promoted:0}));
 const r=compareObservation(blank,marker);assert.equal(r.state,'complete');assert.equal(r.baseline.recallRate,null);assert.equal(r.recallComparable,false);assert.equal(r.activityComparable,false);
});

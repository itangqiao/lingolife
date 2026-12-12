import test from 'node:test';
import assert from 'node:assert/strict';
import {assessStrategy,overlappingMarkers} from '../src/features/learning/model/strategy-benefit.ts';
const timing=(rate,coverage=90)=>({events:30,timed:27,coverage,activeMinutes:5,successesPerHour:rate});
const window=(promoted=50,recallRate=75,breadth=100,review=80)=>({start:'2026-12-01',end:'2026-12-07',activeDays:5,processed:100,promoted,reviewed:40,recallRate,timing:{breadth:timing(breadth),review:timing(review)}});
const assess=(a,b,overlaps=0)=>assessStrategy({version:1,baseline:a,followup:b},overlaps);
test('improvement with sufficient independent evidence merits repeat observation',()=>{
 const r=assess(window(),window(65,80,120,80));
 assert.equal(r.status,'retest');assert.deepEqual(r.metrics.map(x=>x.direction),['up','up','up','stable']);
 assert.equal(r.metrics[0].delta,30);assert.equal(r.metrics[1].delta,5);
});
test('tradeoff and decline remain visible instead of being averaged away',()=>{
 assert.equal(assess(window(),window(65,65,120,80)).status,'tradeoff');
 assert.equal(assess(window(),window(40,75,100,80)).status,'caution');
});
test('coverage, minimum samples and zero baseline suppress unsupported rates',()=>{
 const a=window(),b=window(65,80);b.timing.breadth=timing(200,60);
 assert.equal(assess(a,b).status,'insufficient');
 assert.equal(assess(a,b).metrics[2].delta,null);
 assert.equal(assess(window(0),b).metrics[0].direction,'unknown');
 b.reviewed=19;assert.equal(assess(a,b).metrics[1].direction,'unknown');
});
test('small fluctuations stay stable and nearby experiments are flagged',()=>{
 assert.equal(assess(window(),window(51,76,102,81)).status,'stable');
 const selected={id:'a',date:'2026-12-10'};
 const count=overlappingMarkers(selected,[selected,{id:'b',date:'2026-12-24'},{id:'c',date:'2026-12-25'}]);
 assert.equal(count,1);assert.equal(assess(window(),window(65,80),count).status,'overlap');
});

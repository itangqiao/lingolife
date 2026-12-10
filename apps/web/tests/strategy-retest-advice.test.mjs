import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyRetestAdvice} from '../src/strategy-benefit.ts';
const timing={events:30,timed:27,coverage:90,activeMinutes:5,successesPerHour:100};
const baseline={start:'2026-01-01',end:'2026-01-07',activeDays:5,processed:100,promoted:50,reviewed:40,recallRate:75,timing:{breadth:timing,review:timing}};
const entry=(id,date,promoted=65)=>({id,date,label:'先复习',frozenAt:'2026-06-01',snapshot:{version:1,baseline,followup:{...baseline,promoted}}});
const a=entry('a','2026-01-10'),b=entry('b','2026-02-10');
const advice=(items=[a,b],counts={a:0,b:0},total=items.length,earliest='2026-03-01')=>strategyRetestAdvice(a,items,counts,total,'2026-03-01',earliest);
test('complete repeated improvement permits preparation only after the separation date',()=>{
 assert.equal(advice().reason,'candidate');assert.equal(advice().ready,true);
 assert.equal(advice([a,b],{a:0,b:0},2,'2026-03-02').ready,false);
});
test('truncation, pending and excluded evidence prevent a recommendation',()=>{
 assert.equal(advice([a,b],{a:0,b:0},3).reason,'partial');
 assert.equal(advice([a,b,{...entry('c','2026-03-01'),frozenAt:null}],{a:0,b:0,c:0}).reason,'pending');
 assert.equal(advice([a,b],{a:0}).reason,'excluded');
 assert.equal(advice([a,b],{a:1,b:0}).reason,'excluded');
});
test('mixed outcomes remain observation only',()=>{
 assert.equal(advice([a,entry('b','2026-02-10',35)]).reason,'observe');
});

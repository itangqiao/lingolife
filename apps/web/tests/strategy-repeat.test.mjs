import test from 'node:test';
import assert from 'node:assert/strict';
import {repeatedStrategyEvidence} from '../src/features/learning/model/strategy-benefit.ts';
const timing={events:30,timed:27,coverage:90,activeMinutes:5,successesPerHour:100};
const baseline={start:'2026-01-01',end:'2026-01-07',activeDays:5,processed:100,promoted:50,reviewed:40,recallRate:75,timing:{breadth:timing,review:timing}};
const entry=(id,date,promoted=65,recallRate=75,label='先复习')=>({id,date,label,frozenAt:'2026-12-20',snapshot:{version:1,baseline,followup:{...baseline,promoted,recallRate}}});
test('same-label non-overlapping experiments identify repeated improvement in the same metric',()=>{
 const a=entry('a','2026-01-10'),b=entry('b','2026-02-10'),c=entry('c','2026-03-10',65,75,'另一个策略');
 const r=repeatedStrategyEvidence(a,[a,b,c,b],{a:0,b:0,c:0});
 assert.equal(r.status,'repeated');assert.equal(r.matched,2);assert.equal(r.comparable,2);assert.equal(r.metrics[0].up,2);
});
test('different improving indicators and adverse effects remain distinct',()=>{
 const a=entry('a','2026-01-10'),b=entry('b','2026-02-10',50,85),c=entry('c','2026-03-10',40);
 assert.equal(repeatedStrategyEvidence(a,[a,b],{a:0,b:0}).status,'single');
 assert.equal(repeatedStrategyEvidence(a,[a,b,c],{a:0,b:0,c:0}).status,'mixed');
});
test('unknown counts, overlaps, missing metrics and pending snapshots are excluded',()=>{
 const a=entry('a','2026-01-10'),b=entry('b','2026-02-10'),c=entry('c','2026-03-10'),d=entry('d','2026-04-10'),e={...entry('e','2026-05-10'),frozenAt:null},f=entry('f','2026-06-10');
 f.snapshot.followup={...f.snapshot.followup,reviewed:0,recallRate:null};
 const r=repeatedStrategyEvidence(a,[a,b,c,d,e,f],{a:0,c:1,d:0,e:0,f:0});
 assert.equal(r.comparable,2);assert.equal(r.excluded.unchecked,1);assert.equal(r.excluded.overlap,1);assert.equal(r.excluded.pending,1);assert.equal(r.excluded.insufficient,1);
});
test('loaded neighboring dates invalidate stale zero overlap counts',()=>{
 const a=entry('a','2026-01-10'),b=entry('b','2026-01-24',65,75,'另一个策略');
 const r=repeatedStrategyEvidence(a,[a,b],{a:0,b:0});
 assert.equal(r.comparable,0);assert.equal(r.excluded.overlap,1);assert.equal(r.status,'insufficient');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyEvidenceKind,indexStrategyEvidence,evidenceKinds} from '../src/features/learning/model/strategy-benefit.ts';
const timing={events:30,timed:27,coverage:90,activeMinutes:5,successesPerHour:100};
const window={start:'2026-12-01',end:'2026-12-07',activeDays:5,processed:100,promoted:50,reviewed:40,recallRate:75,timing:{breadth:timing,review:timing}};
const entry=(id,promoted=65)=>({id,frozenAt:'2026-12-20',snapshot:{version:1,baseline:window,followup:{...window,promoted}}});
test('missing overlap evidence never qualifies as a retest',()=>{
 assert.equal(strategyEvidenceKind(entry('a'),{}),'unchecked');
 assert.equal(strategyEvidenceKind(entry('a'),{a:0}),'retest');
 assert.equal(strategyEvidenceKind(entry('a'),{a:1}),'overlap');
 assert.equal(strategyEvidenceKind(entry('a'),{a:-1}),'unchecked');
});
test('all loaded records are categorized exactly once in existing order',()=>{
 const items=[entry('a'),{id:'b'},entry('c',40),entry('d'),{id:'e',frozenAt:'2026-12-20',snapshot:null},entry('f')];
 const groups=indexStrategyEvidence(items,{a:0,c:0,d:2,f:0});
 assert.deepEqual(groups.retest.map(x=>x.id),['a','f']);
 assert.deepEqual(groups.pending.map(x=>x.id),['b']);
 assert.deepEqual(groups.caution.map(x=>x.id),['c']);
 assert.deepEqual(groups.overlap.map(x=>x.id),['d']);
 assert.deepEqual(groups.unsupported.map(x=>x.id),['e']);
 assert.equal(evidenceKinds.reduce((n,k)=>n+groups[k].length,0),items.length);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {allocateReadingTargets,countTargetOccurrences,coverageReport} from '../src/studio-reading-sequence.ts';
const pool=Array.from({length:24},(_,i)=>({id:'w'+i,text:'word'+String.fromCharCode(97+i),meaning:'释义',part:'n.',role:'new',level:'B1',score:24-i}));
const tasks=Array.from({length:4},(_,ordinal)=>({ordinal,level:'B1',prompt:'Write a coherent article'}));
test('assign unique new targets, reserve recurrence, and prefer spaced reuse',()=>{
 const result=allocateReadingTargets(tasks,{B1:pool},8);
 assert.equal(result.length,4);
 assert.ok(result.every(r=>r.targets.length===8&&r.prompt.length<=3000));
 assert.equal(result[0].targets.filter(t=>t.role==='repeat').length,0);
 assert.equal(result[1].targets.filter(t=>t.role==='repeat').length,2);
 assert.ok(result[2].targets.filter(t=>t.role==='repeat').every(t=>t.previousOrdinal===0));
 const fresh=result.flatMap(r=>r.targets.filter(t=>t.role!=='repeat').map(t=>t.id));
 assert.equal(new Set(fresh).size,fresh.length);
 assert.throws(()=>allocateReadingTargets(tasks,{B1:[]},8));
});
test('small pool is bounded, repeats explicit and separate levels never inherit history',()=>{
 const result=allocateReadingTargets([{...tasks[0],level:'A2'},tasks[1]],{A2:pool.slice(0,2),B1:pool.slice(0,2)},6);
 assert.equal(result[0].targets.length,2);
 assert.ok(result[1].targets.every(t=>t.role!=='repeat'));
 assert.throws(()=>allocateReadingTargets([{...tasks[0],prompt:'a'.repeat(3000)}],{B1:pool},8));
});
test('coverage respects word boundaries and paragraph boundaries, reports vocabulary omissions',()=>{
 assert.equal(countTargetOccurrences(['Apply now. apply later; application. re-apply.'],'apply'),2);
 assert.equal(countTargetOccurrences(['take','part','Take part. take, part.'],'take part'),1);
 const targets=[{id:'a',text:'apply',role:'new'},{id:'b',text:'take part',role:'repeat'}];
 const report=coverageReport(['Apply now. Take part.'],[{text:'apply'}],targets);
 assert.equal(report.present,2);assert.equal(report.listed,1);assert.equal(report.rows[1].listed,false);
});

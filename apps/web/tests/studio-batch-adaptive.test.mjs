import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReadingStrategy} from '../src/features/studio/production/model/studio-batch-adaptive.ts';
import {allocateReadingTargets} from '../src/features/studio/reading/model/studio-reading-sequence.ts';
const feedback=(mode,extra={})=>({since:'2026-09-01T00:00:00Z',limited:false,summary:{documents:4,correct:12,total:16,accuracy:75,timedDocuments:0,estimatedWpm:null,lookupClicksPer100Words:null,mode},instruction:'保持目标等级',...extra});
test('feedback strategies stay within the user cap and fall back for incomplete evidence',()=>{
 const low=buildReadingStrategy('A2',8,feedback('consolidate'));assert.equal(low.count,6);assert.equal(low.reviewRatio,.5);
 assert.equal(buildReadingStrategy('A2',4,feedback('consolidate')).count,4);
 const high=buildReadingStrategy('B1',8,feedback('stretch'));assert.equal(high.count,8);assert.equal(high.reviewRatio,.2);
 const limited=buildReadingStrategy('B1',8,feedback('stretch',{limited:true}));assert.equal(limited.mode,'insufficient');assert.equal(limited.reviewRatio,.3);
 const few=buildReadingStrategy('B1',8,feedback('stretch',{summary:{...feedback('stretch').summary,documents:2}}));assert.equal(few.mode,'insufficient');
 assert.throws(()=>buildReadingStrategy('B1',11,feedback('maintain')));
});
test('allocation applies independent level budgets and fills review quota from current eligible words',()=>{
 const pool=Array.from({length:20},(_,i)=>({id:'w'+i,text:'word'+String.fromCharCode(97+i),meaning:'释义',part:'n.',level:'B1',role:i<10?'new':'review',score:20-i}));
 const tasks=[{ordinal:0,level:'A2',prompt:'A2 reading'},{ordinal:1,level:'B1',prompt:'B1 reading'}];
 const allocations=allocateReadingTargets(tasks,{A2:pool,B1:pool},8,[],{A2:{count:6,reviewRatio:.5},B1:{count:8,reviewRatio:.2}});
 assert.deepEqual(allocations.map(r=>[r.targets.length,r.targets.filter(w=>w.role==='review'||w.role==='repeat').length]),[[6,3],[8,1]]);
 assert.throws(()=>allocateReadingTargets(tasks,{A2:pool,B1:pool},8,[],{A2:{count:9,reviewRatio:.5}}));
 const sparse=allocateReadingTargets(tasks.slice(0,1),{A2:pool.filter(w=>w.role==='new')},8,[],{A2:{count:6,reviewRatio:.5}});assert.equal(sparse[0].targets.length,6);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeExecution} from '../src/features/learning/model/strategy-benefit.ts';
test('unreported days stay distinct from skipped or partial reports',()=>{
 assert.deepEqual(summarizeExecution('2026-12-10'),{recorded:0,done:0,partial:0,skipped:0,missing:7,coverage:0,fullRate:null,sufficient:false});
 const result=summarizeExecution('2026-12-10',[{date:'2026-12-11',status:'done'},{date:'2026-12-12',status:'partial'},{date:'2026-12-13',status:'skipped'}]);
 assert.equal(result.recorded,3);assert.equal(result.missing,4);assert.equal(result.coverage,42.9);assert.equal(result.fullRate,33.3);assert.equal(result.sufficient,false);
});
test('window boundaries, duplicates and conflicting records cannot inflate evidence',()=>{
 const days=Array.from({length:5},(_,i)=>({date:'2026-12-'+(11+i),status:'done'}));
 assert.equal(summarizeExecution('2026-12-10',days).sufficient,true);
 assert.equal(summarizeExecution('2026-12-10',[...days,{date:'2026-12-11',status:'done'},{date:'2026-12-10',status:'done'},{date:'2026-12-18',status:'done'}]).recorded,5);
 const conflict=summarizeExecution('2026-12-10',[...days,{date:'2026-12-11',status:'skipped'}]);
 assert.equal(conflict.recorded,4);assert.equal(conflict.sufficient,false);
});

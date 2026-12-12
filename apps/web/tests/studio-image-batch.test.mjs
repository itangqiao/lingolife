import test from 'node:test';import assert from 'node:assert/strict';import {planImageBatch,runImageBatch} from '../src/features/studio/model/studio-image-batch.ts';
const jobs=Array.from({length:8},(_,i)=>({key:String(i),fingerprint:'v1',prompt:'scene',references:[]}));
test('batch is bounded by requested cap and remaining budget',()=>{assert.equal(planImageBatch(jobs,5,2).length,2);assert.equal(planImageBatch(jobs,6,10).length,0);assert.equal(planImageBatch([jobs[0],jobs[0],...jobs],5,10).length,5)});
test('batch stops before next request',async()=>{let stop=false;const seen=[];assert.equal(await runImageBatch(jobs,()=>stop,async j=>{seen.push(j.key);stop=true}),1);assert.deepEqual(seen,['0'])});
test('failed request stops subsequent requests',async()=>{let n=0;await assert.rejects(()=>runImageBatch(jobs,()=>false,async()=>{n++;throw Error('provider failure')}));assert.equal(n,1)});

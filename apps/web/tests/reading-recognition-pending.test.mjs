import test from 'node:test';
import assert from 'node:assert/strict';
import {updatePendingRecognition} from '../src/features/reading/model/reading-recognition-pending.ts';
test('concurrent target saves retain leave protection until the final save settles',()=>{
 const initial=new Set();
 const a=updatePendingRecognition(initial,'address',true);
 const both=updatePendingRecognition(a,'run',true);
 const one=updatePendingRecognition(both,'address',false);
 const empty=updatePendingRecognition(one,'run',false);
 assert.deepEqual([...one],['run']);assert.equal(empty.size,0);
 assert.equal(initial.size,0);assert.deepEqual([...both],['address','run']);
});
test('duplicate start or settlement does not release another target',()=>{
 const a=updatePendingRecognition(new Set(['address','run']),'address',true);
 assert.equal(a.size,2);
 const b=updatePendingRecognition(a,'address',false);
 assert.deepEqual([...updatePendingRecognition(b,'address',false)],['run']);
});

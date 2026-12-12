import test from 'node:test';
import assert from 'node:assert/strict';
import {recognitionFeedback,recognitionProgress} from '../src/features/collocations/model/collocation-preview.ts';
test('local recognition results do not mutate the prior feedback list',()=>{
 const initial=[];
 const a=recognitionFeedback(initial,0,'a',true);
 const b=recognitionFeedback(a,1,'b',false);
 assert.deepEqual(initial,[]);
 assert.deepEqual(a,[{id:'a',known:true}]);
 assert.deepEqual(recognitionProgress(b,3),{completed:2,known:1,unfamiliar:1,remaining:1});
});
test('duplicate or out-of-order feedback is rejected and empty progress is valid',()=>{
 const a=[{id:'a',known:true}];
 assert.equal(recognitionFeedback(a,1,'a',false),null);
 assert.equal(recognitionFeedback(a,0,'b',false),null);
 assert.equal(recognitionFeedback(a,1,'',true),null);
 assert.deepEqual(recognitionProgress([],0),{completed:0,known:0,unfamiliar:0,remaining:0});
});

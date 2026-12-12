import test from 'node:test';
import assert from 'node:assert/strict';
import {studioPageState} from '../src/features/studio/catalog/model/studio-pagination.ts';
test('shared studio pagination covers empty, single-page and last-page states',()=>{
 assert.deepEqual(studioPageState(1,0,0),{page:1,pages:1,total:0,canPrev:false,canNext:false});
 assert.deepEqual(studioPageState(1,1,8),{page:1,pages:1,total:8,canPrev:false,canNext:false});
 assert.equal(studioPageState(2,4,100).canNext,true);
 assert.equal(studioPageState(4,4,100).canNext,false);
 assert.equal(studioPageState(4,4,100).canPrev,true);
});
test('shrinking server results keep the previous-page recovery control available',()=>{
 assert.deepEqual(studioPageState(3,1,0),{page:3,pages:1,total:0,canPrev:true,canNext:false});
});

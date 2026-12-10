import test from 'node:test';
import assert from 'node:assert/strict';
import {nextHomeTask,parseHomeMinutes} from '../src/home-learning.ts';
const batch={target:24,due:8,fresh:16,estimatedMinutes:8,reason:'measured'};
const base={checkpointRemaining:0,checkpointPending:0,busy:false,ready:true,wordCount:100,batch,missing:0,cooling:0};
test('unfinished checkpoint has priority over new tasks and budget exhaustion',()=>{
 assert.deepEqual(nextHomeTask({...base,checkpointRemaining:12,checkpointPending:2,busy:true,batch:{...batch,target:0,reason:'budget'}}),{kind:'resume',count:12,pending:2});
});
test('loading and unavailable are not reported as empty inventory',()=>{
 assert.equal(nextHomeTask({...base,busy:true}).kind,'loading');
 assert.equal(nextHomeTask({...base,ready:false,batch:null,wordCount:0}).kind,'unavailable');
});
test('successful recommendation preserves planned counts and measured time',()=>{
 assert.deepEqual(nextHomeTask(base),{kind:'batch',...batch});
});
test('completed budget, empty bank, missing meaning and cooling use distinct actions',()=>{
 const empty={...batch,target:0,due:0,fresh:0,reason:'inventory'};
 assert.equal(nextHomeTask({...base,wordCount:0,batch:empty}).kind,'import');
 assert.deepEqual(nextHomeTask({...base,batch:{...empty,reason:'budget'},missing:5}),{kind:'reading',reason:'budget'});
 assert.deepEqual(nextHomeTask({...base,batch:empty,missing:5}),{kind:'fill',count:5});
 assert.deepEqual(nextHomeTask({...base,batch:empty,cooling:8}),{kind:'reading',reason:'cooling'});
 assert.equal(nextHomeTask({...base,batch:{...empty,reason:'time'}}).kind,'time');
});
test('only exact supported URL time choices are accepted',()=>{
 assert.equal(parseHomeMinutes('5'),5);assert.equal(parseHomeMinutes('30'),30);
 for(const v of ['05','15','10x',10,['10'],null,undefined])assert.equal(parseHomeMinutes(v),null);
});

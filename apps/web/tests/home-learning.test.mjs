import test from 'node:test';
import assert from 'node:assert/strict';
import {nextHomeTask,parseHomeMinutes,nextStoryChapter} from '../src/features/home/model/home-learning.ts';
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

const personalPlan={bankId:'bank-a',review:{due:8,remaining:3}};
test('actual due personal senses precede sprint within the daily recommendation and preserve bank scope',()=>{
 assert.deepEqual(nextHomeTask({...base,personalPlan,currentBankId:'bank-a'}),{kind:'personal-review',count:3,bankId:'bank-a'});
 assert.deepEqual(nextHomeTask({...base,personalPlan:{bankId:null,review:{due:2,remaining:7}},currentBankId:null}),{kind:'personal-review',count:2,bankId:null});
 assert.equal(nextHomeTask({...base,ready:false,batch:null,personalPlan,currentBankId:'bank-a'}).kind,'personal-review');
});
test('resume and loading take precedence; stale, failed, exhausted and fresh-only review plans fall back',()=>{
 const input={...base,personalPlan,currentBankId:'bank-a'};
 assert.equal(nextHomeTask({...input,checkpointRemaining:2,personalPending:true}).kind,'resume');
 assert.equal(nextHomeTask({...input,personalPending:true}).kind,'loading');
 assert.equal(nextHomeTask({...input,currentBankId:'bank-b'}).kind,'batch');
 assert.equal(nextHomeTask({...input,personalPlan:null}).kind,'batch');
 assert.equal(nextHomeTask({...input,personalPlan:{bankId:'bank-a',review:{due:8,remaining:0}}}).kind,'batch');
 assert.equal(nextHomeTask({...input,personalPlan:{bankId:'bank-a',review:{due:0,remaining:3}}}).kind,'batch');
});

test('story continues the first ready chapter at the selected level without changing the vocabulary checkpoint',()=>{
 const chapters=[{id:'first',status:'completed'},{id:'second',status:'ready'},{id:'third',status:'locked'}];
 const story={level:'B1',chapters};
 assert.equal(nextStoryChapter(story,'B1'),chapters[1]);
 assert.equal(nextStoryChapter(story,'A2'),null);
 assert.equal(nextHomeTask({...base,checkpointRemaining:3}).kind,'resume');
});
test('empty, completed, locked and unusable story targets never deep-link to a chapter',()=>{
 assert.equal(nextStoryChapter(null,'B2'),null);
 for(const chapters of [[],[{id:'last',status:'completed'}],[{id:'later',status:'locked'}],[{id:' ',status:'ready'}]]){
  assert.equal(nextStoryChapter({level:'B2',chapters},'B2'),null);
 }
});

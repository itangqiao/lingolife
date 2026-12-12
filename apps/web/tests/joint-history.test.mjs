import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeJointPlanStore,replaceJointPlan,jointHistoryLimit} from '../src/features/learning/model/joint-history.ts';
const plan=(minute)=>({version:1,since:new Date(Date.UTC(2026,11,10,0,minute)).toISOString(),total:10,sprintMinutes:5,sprintTarget:10,ids:['a'],reinforcement:1,secondsPerWord:30});
test('legacy current snapshot upgrades without discarding it; replacement archives exact cutoff',()=>{
 const original=decodeJointPlanStore(JSON.stringify(plan(0)));
 assert.deepEqual(original.current,plan(0));assert.deepEqual(original.history,[]);
 const next=replaceJointPlan(original,plan(1));
 assert.deepEqual(next.history,[{plan:plan(0),until:plan(1).since}]);
 assert.deepEqual(next.current,plan(1));assert.deepEqual(decodeJointPlanStore(JSON.stringify(next)),next);
 assert.deepEqual(original.history,[]);
});
test('bounded history preserves newest entries and rejects equal or reversed replacement',()=>{
 let store=decodeJointPlanStore(null);
 for(let i=0;i<=jointHistoryLimit+1;i++)store=replaceJointPlan(store,plan(i));
 assert.equal(store.history.length,jointHistoryLimit);assert.equal(store.history[0].plan.since,plan(jointHistoryLimit).since);
 assert.throws(()=>replaceJointPlan(store,plan(0)));assert.throws(()=>replaceJointPlan(store,store.current));
});
test('corrupt or overlapping archived intervals are rejected',()=>{
 const store=replaceJointPlan(decodeJointPlanStore(JSON.stringify(plan(0))),plan(1));
 assert.throws(()=>decodeJointPlanStore(JSON.stringify({...store,history:[{plan:plan(0),until:plan(2).since}]})));
 assert.throws(()=>decodeJointPlanStore(JSON.stringify({...store,history:[{plan:plan(0),until:'bad'}]})));
});

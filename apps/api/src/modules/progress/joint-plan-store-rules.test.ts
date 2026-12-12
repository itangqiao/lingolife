import test from 'node:test';
import assert from 'node:assert/strict';
import {parseJointStore,parseJointMutation,replaceServerJointPlan} from './joint-plan-store-rules';
const at=(minute:number)=>new Date(Date.UTC(2026,11,10,8,minute));
const plan=(minute:number)=>({version:1,since:at(minute).toISOString(),total:20,sprintMinutes:10,sprintTarget:20,ids:['a','b'],reinforcement:1,secondsPerWord:30});
test('import v1 and canonical v2 history; reject future, overlapping, malformed plans',()=>{
 assert.deepEqual(parseJointStore(plan(1),at(5)),{version:2,current:plan(1),history:[]});
 const s={version:2,current:plan(3),history:[{plan:plan(1),until:at(3).toISOString()}]};
 assert.deepEqual(parseJointStore(s,at(5)),s);
 assert.throws(()=>parseJointStore({...s,history:[{plan:plan(1),until:at(4).toISOString()}]},at(5)));
 assert.throws(()=>parseJointStore(plan(6),at(5)));
 assert.throws(()=>parseJointStore({...plan(1),ids:['a','a']},at(5)));
});
test('server time replaces client time and archive boundary is preserved',()=>{
 const s=parseJointStore(plan(1),at(5)),next=replaceServerJointPlan(s,plan(2),at(5));
 assert.equal(next.current?.since,at(5).toISOString());assert.deepEqual(next.history,[{plan:plan(1),until:at(5).toISOString()}]);
 assert.throws(()=>replaceServerJointPlan(next,plan(2),at(5)));
 assert.throws(()=>replaceServerJointPlan(s,{...plan(2),secondsPerWord:400},at(5)));
});
test('bounded archive retention, strict expected revision and explicit import',()=>{
 let s=parseJointStore(plan(0),at(1));
 for(let i=1;i<=35;i++)s=replaceServerJointPlan(s,plan(0),at(i));
 assert.equal(s.history.length,30);assert.equal(s.history[0].until,at(35).toISOString());
 assert.equal(parseJointMutation({mode:'save',expectedRevision:1,plan:plan(1)}).expectedRevision,1);
 assert.throws(()=>parseJointMutation({mode:'save',plan:plan(1)}));
 assert.throws(()=>parseJointMutation({mode:'import',expectedRevision:1,store:s}));
});

test('accept a full thirty-minute sprint without review and reject over-allocation',()=>{
 const full={...plan(1),total:30,sprintMinutes:30,ids:[],reinforcement:0};assert.deepEqual(parseJointStore(full,at(5)).current,full);assert.throws(()=>parseJointStore({...full,ids:['a']},at(5)));
});

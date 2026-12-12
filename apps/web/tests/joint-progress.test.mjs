import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeJointSnapshot,summarizeJointProgress} from '../src/features/learning/model/joint-progress.ts';
const since='2026-12-10T08:00:00.000Z',asOf='2026-12-10T08:20:00.000Z',at='2026-12-10T08:01:00.000Z';
const plan={version:1,since,total:20,sprintMinutes:10,sprintTarget:20,ids:['a','b'],reinforcement:1,secondsPerWord:30};
test('validate snapshot bounds and reject invalid or duplicate review targets',()=>{
 assert.deepEqual(decodeJointSnapshot(JSON.stringify(plan)),plan);
 assert.equal(decodeJointSnapshot(null),null);
 for(const p of [{...plan,ids:['a','a']},{...plan,sprintMinutes:30},{...plan,secondsPerWord:400},{...plan,since:'bad'},{...plan,sprintTarget:101}])assert.throws(()=>decodeJointSnapshot(JSON.stringify(p)));
});
test('match exact server event identities, first review and distinct sprint word counts',()=>{
 const data={since,asOf,closed:false,truncated:false,reviews:[{id:'r2',wordId:'a',createdAt:asOf,correct:true},{id:'r1',wordId:'a',createdAt:at,correct:false},{id:'other',wordId:'c',createdAt:at,correct:true},{id:'old',wordId:'b',createdAt:since,correct:true}],breadth:[{id:'s1',wordId:'n',createdAt:at,action:'later',before:'NEW',after:'NEW'},{id:'s2',wordId:'n',createdAt:asOf,action:'known',before:'NEW',after:'PASSIVE'}]};
 const r=summarizeJointProgress(plan,data,[{id:'r1',wordId:'a',milliseconds:12000},{id:'r2',wordId:'a',milliseconds:50000}],[{id:'s1',wordId:'wrong',milliseconds:20000},{id:'s2',wordId:'n',milliseconds:15000}]);
 assert.equal(r.reviewed,1);assert.equal(r.reinforced,1);assert.equal(r.correct,0);assert.deepEqual(r.remaining,['b']);assert.equal(r.sprintWords,1);assert.equal(r.promoted,1);assert.equal(r.totalMilliseconds,27000);assert.equal(r.sprintTime.timed,1);
});
test('missing timing stays unknown and unrelated observations cannot complete plan',()=>{
 const data={since,asOf,closed:false,truncated:false,reviews:[],breadth:[]};
 const r=summarizeJointProgress(plan,data,[],[]);assert.equal(r.totalMilliseconds,null);assert.equal(r.reviewed,0);assert.deepEqual(r.remaining,plan.ids);
 assert.throws(()=>summarizeJointProgress(plan,{...data,since:asOf},[],[]));
});

test('server timing takes precedence and remains visible without local samples',()=>{
 const data={since,asOf,closed:false,truncated:false,reviews:[{id:'r1',wordId:'a',createdAt:at,correct:true,activeMillis:12000}],breadth:[{id:'s1',wordId:'n',createdAt:at,action:'known',before:'NEW',after:'PASSIVE',activeMillis:18000}]};
 const r=summarizeJointProgress(plan,data,[{id:'r1',wordId:'a',milliseconds:30000}],[]);
 assert.equal(r.totalMilliseconds,30000);assert.equal(r.reviewTime.timed,1);assert.equal(r.sprintTime.timed,1);
 assert.equal(summarizeJointProgress(plan,data,[],[]).totalMilliseconds,30000);
});

test('accept a full 30-minute sprint with no review target',()=>{
 const full={...plan,total:30,sprintMinutes:30,ids:[],reinforcement:0};assert.deepEqual(decodeJointSnapshot(JSON.stringify(full)),full);assert.throws(()=>decodeJointSnapshot(JSON.stringify({...full,ids:['a']})));
});

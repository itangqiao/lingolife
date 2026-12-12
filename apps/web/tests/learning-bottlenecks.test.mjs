import test from 'node:test';
import assert from 'node:assert/strict';
import {learningBottlenecks} from '../src/features/learning/model/learning-bottlenecks.ts';
const day=(processed,promoted,reviewed,correct)=>({date:'2026-12-01',processed,promoted,reviewed,correct});
const week=(d)=>Array.from({length:7},()=>d);
const prior=week(day(10,8,5,4));
test('missing history and low activity are distinguished',()=>{
 assert.equal(learningBottlenecks([])[0].kind,'insufficient');
 assert.equal(learningBottlenecks([...prior,...week(day(0,0,0,0))])[0].kind,'activity');
});
test('recall, per-active-day decline and timing coverage use independent evidence',()=>{
 const rows=[...prior,...week(day(5,3,5,2))];
 const result=learningBottlenecks(rows,{breadth:{events:35,timed:7},review:{events:35,timed:7}});
 assert.deepEqual(result.map(r=>r.kind),['recall','accumulation','timing']);
 assert.match(result[1].detail,/63%/);
});
test('sufficient stable results and sparse evidence use conservative messages',()=>{
 assert.equal(learningBottlenecks([...prior,...prior],{breadth:{events:70,timed:35},review:{events:35,timed:18}})[0].kind,'steady');
 assert.equal(learningBottlenecks([...prior,...week(day(10,8,1,0))])[0].kind,'insufficient');
});

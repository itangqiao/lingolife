import test from 'node:test';
import assert from 'node:assert/strict';
import {learningRoadmap} from '../src/learning-roadmap.ts';
const plan={left:40,reviewTarget:10,newTarget:30,due:10,fresh:100,cooling:5,missing:3,goals:[{goal:10000,remaining:7700,shortfall:3000,days:null},{goal:3000,remaining:700,shortfall:0,days:80},{goal:2000,remaining:0,shortfall:0,days:0}]};
const band=(band,due,ready)=>({band,start:(band-1)*1000+1,end:band*1000,total:1000,due,ready,missingMeaning:0,unrecorded:0});
const map={snapshotId:'s',bands:[band(1,0,22),band(2,4,10)]};
const exams=[{key:'exam:雅思',label:'雅思',fresh:100,total:500,unavailable:0},{key:'exam:both',label:'共同词汇',fresh:5,total:50,unavailable:0}];
test('one shared daily batch, frequency prefers due and shared exam membership',()=>{
 const r=learningRoadmap(plan,2300,map,exams,{completed:1,skills:[{focus:'detail',correct:1,total:3}]});
 assert.equal(r.primary.kind,'batch');assert.equal(r.primary.count,40);assert.equal(r.primary.due,10);assert.equal(r.primary.fresh,30);assert.equal(r.next.goal,3000);
 assert.deepEqual(r.alternatives.map(t=>t.kind),['frequency','exam','fill','import','reading']);
 assert.deepEqual(r.alternatives.find(t=>t.kind==='frequency').query,{snapshot:'s',band:'2'});
 assert.equal(r.alternatives.find(t=>t.kind==='exam').query.source,'exam:both');
});
test('budget complete suppresses additional vocabulary quota and keeps genuine gaps',()=>{
 const r=learningRoadmap({...plan,left:0,reviewTarget:0,newTarget:0},2300,map,exams,{completed:0,skills:[]});
 assert.equal(r.budgetComplete,true);assert.equal(r.primary.kind,'fill');
 assert.deepEqual(r.alternatives.map(t=>t.kind),['import','reading']);
});
test('unavailable evidence is not treated as zero or a recommendation',()=>{
 const r=learningRoadmap({...plan,left:40,reviewTarget:0,newTarget:0,missing:0,goals:[]},0,undefined,[{...exams[0],unavailable:1}],null);
 assert.equal(r.primary.kind,'pause');assert.equal(r.final,null);
});
test('reading recommends observed wrong focus and milestone complete remains complete',()=>{
 const r=learningRoadmap({...plan,left:0,reviewTarget:0,newTarget:0,missing:0,goals:[{goal:10000,remaining:0,shortfall:0,days:0}]},10020,undefined,null,{completed:4,skills:[{focus:'detail',correct:5,total:5},{focus:'inference',correct:1,total:4}]});
 assert.equal(r.next,null);assert.equal(r.final.remaining,0);assert.equal(r.primary.focus,'inference');assert.equal(r.primary.count,3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {planJointLearning} from '../src/features/learning/model/joint-learning.ts';
const risk=Array.from({length:15},(_,i)=>'r'+i),regular=Array.from({length:15},(_,i)=>'o'+i);
test('reserve supported sprint duration and cap explicit review to ten distinct words',()=>{
 for(const [minutes,sprint] of [[5,5],[10,5],[20,10],[30,20]]){
  const p=planJointLearning(minutes,true,{reinforcement:risk,regular});
  assert.equal(p.sprintMinutes,sprint);assert.ok(p.ids.length<=10);assert.ok(p.estimatedReviewMinutes+p.sprintMinutes<=minutes);
  assert.equal(p.ids.length,new Set(p.ids).size);
 }
 const p=planJointLearning(10,true,{reinforcement:risk,regular});assert.equal(p.reinforcement,5);assert.equal(p.regular,5);
});
test('deduplicate overlap before allocating and fill unused source capacity',()=>{
 const p=planJointLearning(10,true,{reinforcement:['a','a','b'],regular:['a','c','d','e','f','g','h','i','j','k']});
 assert.equal(p.reinforcement,2);assert.equal(p.regular,8);assert.equal(p.ids.length,10);assert.equal(new Set(p.ids).size,10);
 const short=planJointLearning(5,true,{reinforcement:risk,regular});assert.deepEqual(short.ids,[]);
});
test('when sprint has no work use available time for review without inventing work',()=>{
 const p=planJointLearning(20,false,{reinforcement:['a'],regular:['b']});
 assert.equal(p.sprintMinutes,0);assert.equal(p.reviewMinutes,20);assert.equal(p.estimatedReviewMinutes,1);assert.equal(p.unusedReviewMinutes,19);
 assert.deepEqual(planJointLearning(5,false,{reinforcement:[],regular:[]}).ids,[]);
});

test('daily remaining budget constrains joint review without reducing the sprint reservation',()=>{
 const p=planJointLearning(20,true,{reinforcement:risk,regular},3);
 assert.equal(p.sprintMinutes,10);assert.equal(p.ids.length,3);assert.equal(p.reinforcement,2);assert.equal(p.regular,1);
 const exhausted=planJointLearning(30,true,{reinforcement:risk,regular},0);
 assert.equal(exhausted.sprintMinutes,20);assert.deepEqual(exhausted.ids,[]);
 assert.deepEqual(planJointLearning(10,false,{reinforcement:risk,regular},-1).ids,[]);
 assert.deepEqual(planJointLearning(10,false,{reinforcement:risk,regular},NaN).ids,[]);
});

test('measured review pace reduces batch size without cutting sprint allocation',()=>{
 const p=planJointLearning(10,true,{reinforcement:risk,regular},20,90);
 assert.equal(p.sprintMinutes,5);assert.equal(p.ids.length,3);assert.equal(p.estimatedReviewMinutes,4.5);
 assert.equal(planJointLearning(10,true,{reinforcement:risk,regular},20,NaN).ids.length,10);
});

test('reallocate unused time without reducing baseline targets or feasible reviews',()=>{
 const targets={5:10,10:20,20:40,30:60};
 const full=planJointLearning(30,true,{reinforcement:[],regular:[]},10,30,{sprintTargets:targets});
 assert.equal(full.sprintMinutes,30);assert.equal(full.ids.length,0);assert.equal(full.allocation,'sprint');
 const mixed=planJointLearning(30,true,{reinforcement:risk,regular},10,30,{sprintTargets:targets,mode:'steady'});
 assert.equal(mixed.sprintMinutes,20);assert.equal(mixed.ids.length,10);
 const capped=planJointLearning(20,true,{reinforcement:risk,regular},10,90,{sprintTargets:{5:5,10:5,20:5},mode:'focus'});
 assert.equal(capped.sprintMinutes,5);assert.equal(capped.ids.length,10);assert.equal(capped.reinforcement,7);
 assert.ok(capped.estimatedReviewMinutes+capped.sprintMinutes<=capped.total);
 const empty=planJointLearning(10,true,{reinforcement:[],regular:['a']},10,30,{sprintTargets:{}});
 assert.equal(empty.sprintMinutes,0);assert.deepEqual(empty.ids,['a']);
});
test('focus keeps the new-word reservation and respects daily review capacity',()=>{
 const p=planJointLearning(20,true,{reinforcement:risk,regular},3,30,{sprintTargets:{5:5,10:20,20:40},mode:'focus'});
 assert.equal(p.sprintMinutes,10);assert.equal(p.ids.length,3);assert.equal(p.reinforcement,2);assert.equal(p.focus,true);
 const exhausted=planJointLearning(30,true,{reinforcement:risk,regular},0,30,{sprintTargets:{5:5,10:20,20:40,30:60},mode:'focus'});
 assert.equal(exhausted.sprintMinutes,30);assert.equal(exhausted.ids.length,0);
});

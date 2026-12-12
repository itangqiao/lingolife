import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeReviewGoal,effectiveReviewBudget,reviewGoals} from '../src/features/learning/model/review-goal.ts';
test('only supported persisted presets are accepted; malformed or absent preferences use auto',()=>{
 for(const goal of reviewGoals)assert.equal(decodeReviewGoal(String(goal)),goal);
 for(const raw of [null,'auto','0','35','20.0',' 20','NaN',20,{}])assert.equal(decodeReviewGoal(raw),'auto');
});
test('manual quota uses actual processed count, preserves metadata and clamps remaining',()=>{
 const original={date:'2026-12-10',goal:15,processed:12,left:3,policy:{mode:'focus'}};
 assert.deepEqual(effectiveReviewBudget(original,'auto'),original);
 assert.deepEqual(effectiveReviewBudget(original,25),{...original,goal:25,left:13});
 assert.deepEqual(effectiveReviewBudget(original,10),{...original,goal:10,left:0});
 assert.equal(original.goal,15);assert.equal(original.left,3);
});

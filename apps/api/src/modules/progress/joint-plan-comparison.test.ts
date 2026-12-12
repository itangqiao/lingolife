import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizePlanComparison} from './joint-plan-comparison';
const plan={sprintTarget:10,reviewTarget:4,processed:0,promoted:0,reviewed:0,correct:0,minutes:20};
test('groups actual saved target composition and keeps inactive plans',()=>{
 const [sprint,mixed,review]=summarizePlanComparison([{...plan,reviewTarget:0,processed:12,promoted:8},{...plan,processed:5,reviewed:2,correct:1},plan,{...plan,sprintTarget:0,reviewed:4,correct:3}]);
 assert.equal(sprint.plans,1);assert.equal(sprint.sprintCompletion,100);assert.equal(sprint.reviewCompletion,null);
 assert.equal(mixed.plans,2);assert.equal(mixed.activePlans,1);assert.equal(mixed.sprintCompletion,25);assert.equal(mixed.reviewCompletion,25);assert.equal(mixed.recallRate,50);
 assert.equal(review.sprintCompletion,null);assert.equal(review.recallRate,75);
});
test('empty groups and untested targets preserve unknown rates',()=>{
 const rows=summarizePlanComparison([plan]);
 assert.equal(rows[0].plans,0);assert.equal(rows[0].sprintCompletion,null);
 assert.equal(rows[1].recallRate,null);assert.equal(rows[1].reviewCompletion,0);
});

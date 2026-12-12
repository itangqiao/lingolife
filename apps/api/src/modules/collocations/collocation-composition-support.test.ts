import test from 'node:test';
import assert from 'node:assert/strict';
import { compositionHints, eligibleSupportTargets } from './collocation-composition';
const targets=[{phrase:'make a plan',meaning:'制定计划'},{phrase:'take a break',meaning:'休息'},{phrase:'save money',meaning:'省钱'}];
test('only permissible hints leave server before submission',()=>{
 assert.deepEqual(compositionHints(targets,'full'),targets);
 assert.deepEqual(compositionHints(targets,'meaning'),targets.map(({meaning})=>({meaning})));
 assert.deepEqual(compositionHints(targets,'independent'),[]);
});
test('filter visible target leakage only in reduced support modes',()=>{
 const prompt='How do you make a plan?',guide=['Explain when you take a break.'];
 assert.deepEqual(eligibleSupportTargets(targets,prompt,guide,'Routine','full'),targets);
 assert.deepEqual(eligibleSupportTargets(targets,prompt,guide,'Routine','meaning'),[targets[2]]);
 assert.deepEqual(eligibleSupportTargets(targets,prompt,guide,'Routine','independent'),targets.slice(1));
 assert.deepEqual(eligibleSupportTargets([{phrase:'save money',meaning:'save money 省钱'}],'Costs',[],'Housing','meaning'),[]);
});

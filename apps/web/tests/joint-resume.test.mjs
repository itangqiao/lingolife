import test from 'node:test';
import assert from 'node:assert/strict';
import {sameLearningDay,resumeJointReview,sameSnapshotRaw} from '../src/features/learning/model/joint-resume.ts';
const plan={since:'2026-12-10T08:00:00.000Z',ids:['a','b','c','d']};
const progress={since:plan.since,asOf:'2026-12-10T09:00:00.000Z',closed:false,reviews:[{wordId:'a'}]};
const latest={asOf:'2026-12-10T09:01:00.000Z',jointReview:{reinforcement:['c','a','other'],regular:['b','c']}};
test('resume retains original order, excludes complete, unavailable and unplanned words',()=>{
 assert.deepEqual(resumeJointReview(plan,progress,latest,1),{ids:['b'],remaining:3,unavailable:1,budgetDeferred:1,closed:false});
 assert.deepEqual(resumeJointReview(plan,progress,latest,10).ids,['b','c']);
 assert.deepEqual(resumeJointReview(plan,progress,latest,0).ids,[]);
});
test('closed day, stale progress, and mismatched snapshots block resume',()=>{
 assert.equal(sameLearningDay(plan.since,'2026-12-10T16:00:00.000Z'),false);
 assert.equal(resumeJointReview(plan,progress,{...latest,asOf:'2026-12-10T16:00:00.000Z'},10).closed,true);
 assert.equal(resumeJointReview(plan,{...progress,closed:true},latest,10).closed,true);
 assert.equal(resumeJointReview(plan,{...progress,since:'bad'},latest,10).closed,true);
 assert.equal(resumeJointReview(plan,progress,{...latest,asOf:plan.since},10).closed,true);
 assert.equal(sameSnapshotRaw('old','new'),false);assert.equal(sameSnapshotRaw(null,null),true);
});

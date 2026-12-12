import test from 'node:test';
import assert from 'node:assert/strict';
import {nextLearningStep} from '../src/features/learning/model/continuous-learning.ts';
const base={blocked:false,statusError:false,wordTarget:12,specialties:null,specialtyError:false};
test('pending operations always block transitions',()=>{
 assert.equal(nextLearningStep({...base,blocked:true}).kind,'blocked');
 assert.equal(nextLearningStep({...base,statusError:true}).kind,'retryWords');
 assert.equal(nextLearningStep({...base,wordTarget:null}).kind,'retryWords');
});
test('fresh word batch has priority over independent specialty goals',()=>{
 assert.deepEqual(nextLearningStep({...base,specialtyError:true}),{kind:'words',count:12});
});
test('specialty recommendation respects independent budgets and prioritizes due targets',()=>{
 const specialties=[{kind:'sense',target:20,due:3},{kind:'collocation',target:10,due:8}];
 assert.deepEqual(nextLearningStep({...base,wordTarget:0,specialties}),{kind:'specialty',specialty:'collocation',count:10,due:8});
 assert.deepEqual(nextLearningStep({...base,wordTarget:0,specialties:[{kind:'sense',target:0,due:10},{kind:'collocation',target:2,due:0}]}),{kind:'specialty',specialty:'collocation',count:2,due:0});
});
test('unknown, failure and exhausted specialty budget are distinct',()=>{
 assert.equal(nextLearningStep({...base,wordTarget:0}).kind,'loading');
 assert.equal(nextLearningStep({...base,wordTarget:0,specialtyError:true}).kind,'retrySpecialties');
 assert.equal(nextLearningStep({...base,wordTarget:0,specialties:[]}).kind,'reading');
});

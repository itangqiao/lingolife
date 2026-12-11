import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabularyStageGoals,vocabularyStageResult} from './vocabulary-stage-history';
const first={date:'2025-01-01',capturedAt:new Date('2025-01-01T10:00:00Z'),headwordEstimate:2200,recorded:2500,senseTotal:null,senseKnown:null,wordsWithSenses:null};
test('stage thresholds and current progress are independent of retained history',()=>{
 assert.deepEqual(vocabularyStageGoals,[2000,3000,5000,8000,10000]);
 assert.equal(vocabularyStageResult(2000,2300,first).status,'reached');
 assert.equal(vocabularyStageResult(2000,2300,null).status,'current-only');
 const fell=vocabularyStageResult(2000,1800,first);
 assert.equal(fell.status,'previously-observed');assert.equal(fell.remaining,200);assert.equal(fell.known,1800);assert.equal(fell.firstObserved,first);
 assert.equal(vocabularyStageResult(3000,2300,null).status,'pending');
 assert.equal(vocabularyStageResult(2000,2300,first).known,2000);
});

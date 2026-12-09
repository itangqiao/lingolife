import test from 'node:test';
import assert from 'node:assert/strict';
import {specialtyProgress,specialtyTarget} from './breadth-schedule-rules';
test('daily specialty counts unique successful operations per kind; separate goals',()=>{
 const rows=[{kind:'sense',entityId:'a',action:'known'},{kind:'sense',entityId:'a',action:'later'},{kind:'sense',entityId:'b',action:'later'},{kind:'collocation',entityId:'a',action:'known'}];
 assert.deepEqual(specialtyProgress('sense',rows),{goal:20,processed:2,confirmed:1,deferred:2,left:18});
 assert.deepEqual(specialtyProgress('collocation',rows),{goal:10,processed:1,confirmed:1,deferred:0,left:9});
 assert.equal(specialtyTarget(18,3),3);assert.equal(specialtyTarget(0,50),0);
});

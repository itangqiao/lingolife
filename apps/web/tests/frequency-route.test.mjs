import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFrequencyTarget} from '../src/features/breadth/model/frequency-route.ts';
const sources=[{id:'written',unit:'lemma',_count:{entries:2300}},{id:'spoken',unit:'form',_count:{entries:9000}}];
test('valid map target is restricted to an existing lemma snapshot and covered band',()=>{
 assert.deepEqual(readFrequencyTarget({snapshot:'written',band:'3'},sources),{snapshotId:'written',band:3});
 for(const query of [{snapshot:'written',band:'4'},{snapshot:'written',band:'0'},{snapshot:'written',band:'01'},{snapshot:'written',band:'1.0'},{snapshot:'written',band:['1','2']},{snapshot:['written'],band:'1'},{snapshot:'spoken',band:'1'},{snapshot:'missing',band:'1'},{}])assert.equal(readFrequencyTarget(query,sources),null);
});

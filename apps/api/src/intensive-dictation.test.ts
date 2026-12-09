import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeDictation,dictationOrder } from './intensive-dictation';
test('case, punctuation and apostrophe typography do not affect word alignment',()=>{
 const r=gradeDictation("I'm going to work.","I’M GOING TO WORK!");
 assert.equal(r?.matches,4);assert.equal(r?.wordErrorRate,0);
});
test('omissions, insertions and substitutions are aligned on the server',()=>{
 const r=gradeDictation('I usually take the bus to work','I usually take bus to train work');
 assert.equal(r?.missing,1);assert.equal(r?.extra,1);assert.equal(r?.substitutions,0);assert.equal(r?.matches,6);
 assert.equal(gradeDictation('take the train','take the bus')?.substitutions,1);
});
test('explicit blank response marks all expected words missing; invalid lengths rejected',()=>{
 const r=gradeDictation('take the bus','');
 assert.equal(r?.missing,3);assert.equal(r?.wordErrorRate,1);
 assert.equal(gradeDictation('','hello'),null);assert.equal(gradeDictation('hello','word '.repeat(201)),null);
});
test('latest mistake takes precedence, stable order within groups',()=>{
 const turns=[{index:0},{index:1},{index:2},{index:3}];
 assert.deepEqual(dictationOrder(turns,[{turnIndex:1,errors:2},{turnIndex:0,errors:0},{turnIndex:1,errors:0},{turnIndex:3,errors:0}]).map(t=>t.index),[1,2,0,3]);
});

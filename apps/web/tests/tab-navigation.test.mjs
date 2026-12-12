import test from 'node:test';
import assert from 'node:assert/strict';
import {nextTab} from '../src/shared/lib/tab-navigation.ts';
test('horizontal tabs support wraparound and Home/End without intercepting other keys',()=>{
 const tabs=['coverage','tools','words'];
 assert.equal(nextTab('ArrowRight',tabs,'words'),'coverage');
 assert.equal(nextTab('ArrowLeft',tabs,'coverage'),'words');
 assert.equal(nextTab('Home',tabs,'tools'),'coverage');
 assert.equal(nextTab('End',tabs,'coverage'),'words');
 assert.equal(nextTab('Tab',tabs,'coverage'),undefined);
 assert.equal(nextTab('ArrowDown',tabs,'coverage'),undefined);
 assert.equal(nextTab('ArrowLeft',tabs,'missing'),undefined);
});

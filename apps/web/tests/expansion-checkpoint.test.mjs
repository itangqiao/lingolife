import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreExpansion} from '../src/expansion-checkpoint.ts';
test('restore only original still valid content in original order',()=>{
 const a={id:'a',kind:'sense',senseFingerprint:'one'},b={id:'b',kind:'collocation',senseFingerprint:'one',fingerprint:'two',version:1},c={id:'c',kind:'phrase'};
 assert.deepEqual(restoreExpansion([a,b,c],[c,{...b,version:2},a,{id:'d',kind:'sense'}]),[a,c]);
});

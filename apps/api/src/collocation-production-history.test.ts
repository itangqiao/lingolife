import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRevision } from './collocation-production-history';
test('revisions require an actual text change and preserve user input',()=>{
 const original='I need make a decision.';
 assert.equal(validateRevision(original,' I need to make a decision. '),'I need to make a decision.');
 assert.throws(()=>validateRevision(original,' I need  make a decision. '));
 assert.equal(validateRevision('i need help.','I need help.'),'I need help.');
 assert.throws(()=>validateRevision(original,' '));
 assert.throws(()=>validateRevision(original,'x'.repeat(2001)));
});

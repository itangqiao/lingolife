import test from 'node:test';
import assert from 'node:assert/strict';
import { missingExampleWhere, validateQueueExample } from './personal-sense-examples';
test('example queue uses active empty senses and optional scope',()=>{
  assert.deepEqual(missingExampleWhere(),{archivedAt:null,example:''});
  assert.deepEqual(missingExampleWhere('bank','sense'),{archivedAt:null,example:'',word:{banks:{some:{bankId:'bank'}}},id:'sense'});
});
test('example queue validates the exact original form with existing quiz rules',()=>{
  assert.equal(validateQueueExample('  Keep a record of the event.  ','record'),'Keep a record of the event.');
  assert.equal(validateQueueExample('Look after your brother.','look after'),'Look after your brother.');
  for(const text of ['','record','I recorded it.','The records are here.','Record a record.','I have a recorder.'])assert.throws(()=>validateQueueExample(text,'record'));
  assert.throws(()=>validateQueueExample('record '+'x'.repeat(4000),'record'));
});

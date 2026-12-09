import test from 'node:test';
import assert from 'node:assert/strict';
import { checkExampleAction } from './sense-example-library';
test('primary examples cannot be archived or replaced from the library',()=>{
 const row={text:'Keep a record.',archivedAt:null};
 assert.throws(()=>checkExampleAction('archive',row,row.text));
 assert.throws(()=>checkExampleAction('replace',row,row.text));
 assert.doesNotThrow(()=>checkExampleAction('primary',row,row.text));
 assert.doesNotThrow(()=>checkExampleAction('archive',row,'Another record.'));
});
test('archived examples must be restored before reuse',()=>{
 const row={text:'Keep a record.',archivedAt:new Date()};
 for(const action of ['archive','primary','replace'] as const)assert.throws(()=>checkExampleAction(action,row,'Another record.'));
 assert.doesNotThrow(()=>checkExampleAction('restore',row,'Another record.'));
 assert.throws(()=>checkExampleAction('restore',{...row,archivedAt:null},'Another record.'));
});

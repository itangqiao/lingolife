import test from 'node:test';
import assert from 'node:assert/strict';
import { exampleSource, exampleHash } from './sense-example-library';
const candidate={source:'story' as const,sourceId:'v1',label:'Chapter',location:'scene 1',level:'A2',example:'Keep a record.'};
test('source selection verifies original text and location',()=>{
 assert.deepEqual(exampleSource(candidate.example,{sourceId:'v1',sourceLocation:'scene 1'},[candidate]),{sourceKind:'story',sourceId:'v1',sourceLabel:'Chapter',sourceLocation:'scene 1',sourceLevel:'A2'});
 assert.throws(()=>exampleSource('Keep a record of it.',{sourceId:'v1',sourceLocation:'scene 1'},[candidate]));
 assert.throws(()=>exampleSource(candidate.example,{sourceId:'v1'},[candidate]));
 assert.deepEqual(exampleSource('Keep a record.',{},[candidate]),{sourceKind:'manual'});
});
test('hash handles long Unicode examples with a fixed size index key',()=>{
 assert.equal(exampleHash('例句'.repeat(2000)).length,32);
 assert.equal(exampleHash('abc'),'900150983cd24fb0d6963f7d28e17f72');
 assert.notEqual(exampleHash('Keep a record.'),exampleHash('Keep a record of it.'));
});

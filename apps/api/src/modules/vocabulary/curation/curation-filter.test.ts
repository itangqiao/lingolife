import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCurationFilter, curationWordWhere } from './curation-filter';

test('curation filter accepts only explicit supported queue names',()=>{
  assert.equal(parseCurationFilter(undefined),'all');
  for(const value of ['all','unbuilt','built','part','meaning','phonetic','example'])assert.equal(parseCurationFilter(value),value);
  for(const value of ['',null, ['all'], 'unknown', 1])assert.equal(parseCurationFilter(value),null);
});
test('unbuilt and built queues exclude archived senses from active counts',()=>{
  assert.deepEqual(curationWordWhere('unbuilt',''),{personalSenses:{none:{archivedAt:null}}});
  assert.deepEqual(curationWordWhere('built',''),{personalSenses:{some:{archivedAt:null}}});
});
test('search and missing summary filters compose without overwriting each other',()=>{
  assert.deepEqual(curationWordWhere('part','record'),{OR:[{text:{contains:'record',mode:'insensitive'}},{meaning:{contains:'record',mode:'insensitive'}}],part:''});
  for(const field of ['meaning','phonetic','example'] as const)assert.deepEqual(curationWordWhere(field,''),{[field]:''});
  assert.deepEqual(curationWordWhere('all',''),{});
});

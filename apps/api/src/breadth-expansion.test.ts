import test from 'node:test';
import assert from 'node:assert/strict';
import {expansionKind,sortExpansion} from './breadth-expansion';
test('specialized queues accept only supported kinds',()=>{
 for(const kind of ['sense','collocation','phrase'])assert.equal(expansionKind(kind),kind);
 assert.throws(()=>expansionKind('word'));
 assert.throws(()=>expansionKind(['sense']));
});
test('frequency order precedes unknown ranks, with stable headword and id order',()=>{
 const rows=[{id:'d',rank:null,headword:'a'},{id:'c',rank:20,headword:'b'},{id:'b',rank:20,headword:'a'},{id:'a',rank:3,headword:'z'}];
 assert.deepEqual(sortExpansion(rows).map(x=>x.id),['a','b','c','d']);
 assert.equal(rows[0].id,'d');
});

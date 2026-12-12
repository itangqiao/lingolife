import test from 'node:test';
import assert from 'node:assert/strict';
import {groupSenseBatch,orderSenseBatch,senseReadingSelection} from '../src/features/vocabulary/model/sense-batch.ts';
const row=(id,wordId,headword='address',kind='sense')=>({id,wordId,headword,kind});
test('same word IDs group in first queue occurrence order with independent sense order',()=>{
 const rows=[row('a','w1'),row('b','w2'),row('c','w1'),row('d','w3','run'),row('e','w1','address','collocation')];
 const contexts=[{wordId:'w1',knownCount:1,known:[{id:'known',part:'n.',meaning:'地址',example:'',mastery:'PASSIVE'}]}];
 const groups=groupSenseBatch(rows,contexts);
 assert.deepEqual(groups.map(g=>[g.wordId,g.items.map(i=>i.id)]),[['w1',['a','c']],['w2',['b']],['w3',['d']]]);
 assert.equal(groups[0].context,contexts[0]);assert.equal(groups[1].context,null);
 assert.equal(rows.length,5);
});
test('only pending batch items are grouped after individual completion or restore',()=>{
 const a=row('a','w1'),b=row('b','w2'),c=row('c','w1');
 const all=[a,b,c];
 const ordered=orderSenseBatch(all);
 assert.deepEqual(ordered.map(i=>i.id),['a','c','b']);
 assert.deepEqual(groupSenseBatch(ordered.filter(i=>i.id!=='a'),[]).map(g=>g.wordId),['w1','w2']);
 assert.deepEqual(orderSenseBatch(ordered),ordered);
 assert.deepEqual(groupSenseBatch([c],[])[0].items,[c]);
 assert.deepEqual(groupSenseBatch([],[]),[]);
});

test('sense reading chooses literal headwords from successful outcomes, with deferred priority',()=>{
 const result=(text,action='known',kind='sense')=>({text,action,kind});
 assert.deepEqual(senseReadingSelection([result('address'),result('Run'),result(' ADDRESS ','later'),result('charge','later'),result('look up','later'),result('bad.*','later'),result('depend','later','collocation')]),['address','charge','run']);
 assert.deepEqual(senseReadingSelection([]),[]);
 assert.equal(senseReadingSelection(Array.from({length:10},(_,i)=>result(String.fromCharCode(97+i)))).length,8);
 const long=senseReadingSelection(Array.from({length:8},(_,i)=>result(String.fromCharCode(97+i).repeat(99))));
 assert.equal(long.length,4);assert.ok(long.join(', ').length<=500);
});

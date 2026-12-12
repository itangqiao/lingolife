import test from 'node:test';
import assert from 'node:assert/strict';
import {collocationReadingTarget,collocationReadingLocation,expansionReadingSelection} from '../src/features/collocations/model/collocation-reading.ts';
test('normalize literal multiword expressions and reuse the unopened reading route',()=>{
 assert.equal(collocationReadingTarget('  Look   forward to '),'look forward to');
 assert.equal(collocationReadingTarget('one’s own'),"one's own");
 assert.deepEqual(collocationReadingLocation(['Depend on','depend ON','responsible for']),{name:'reading-lab',query:{targets:'depend on, responsible for',unopened:'1'}});
});
test('reject ambiguous templates, delimiters, single words and excessive length',()=>{
 for(const phrase of ['take','take (a) look','take/look at','take, make','take ... into account','处理 问题','', 'a b c d e f g h i'])assert.equal(collocationReadingTarget(phrase),null);
 assert.equal(collocationReadingLocation(['depend on','take ... into account']),null);
 assert.equal(collocationReadingLocation([]),null);
 assert.equal(collocationReadingLocation(Array(9).fill('depend on')),null);
 assert.equal(collocationReadingLocation(Array.from({length:8},(_,i)=>String.fromCharCode(97+i).repeat(90)+' on')),null);
});

test('batch reading prioritizes deferred chunks across senses and deduplicates literal phrases',()=>{
 const result=(text,action='known',kind='collocation')=>({text,action,kind});
 const rows=[result('Depend on'),result('take part'),result('depend ON','later'),result('look forward to','later','phrase'),result('take (a) look','later'),result('look after','later','sense'),result('single','later')];
 assert.deepEqual(expansionReadingSelection(rows),['depend on','look forward to','take part']);
 assert.deepEqual(expansionReadingSelection([]),[]);
 assert.equal(expansionReadingSelection(Array.from({length:10},(_,i)=>result('take '+String.fromCharCode(97+i)))).length,8);
 const long=expansionReadingSelection(Array.from({length:8},(_,i)=>result(String.fromCharCode(97+i).repeat(90)+' on')));
 assert.equal(long.length,5);assert.ok(collocationReadingLocation(long));
});

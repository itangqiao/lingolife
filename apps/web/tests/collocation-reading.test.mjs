import test from 'node:test';
import assert from 'node:assert/strict';
import {collocationReadingTarget,collocationReadingLocation} from '../src/collocation-reading.ts';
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

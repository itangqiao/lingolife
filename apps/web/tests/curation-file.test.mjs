import test from 'node:test';
import assert from 'node:assert/strict';
import {guessColumns,mapCurationFile,defaultMapping} from '../src/curation-file.ts';
test('detect reordered Chinese and English headers, optional example',()=>{
 const rows=[['释义','POS','Word','例句'],['书','n.','book','Read a book.']];
 const map=guessColumns(rows[0]);assert.deepEqual(map,{word:2,part:1,meaning:0,example:3});
 assert.equal(mapCurationFile(rows,map,true),'book\tn.\t书\tRead a book.');
 assert.deepEqual(guessColumns(['word','part','meaning']),{word:0,part:1,meaning:2,example:-1});
});
test('preserve incomplete nonempty rows for later validation and skip blank rows',()=>{
 assert.equal(mapCurationFile([['book','','书'],[],['','v.','预订']],defaultMapping,false),'book\t\t书\t\n\tv.\t预订\t');
});
test('reject repeated columns, embedded tabs/newlines and oversized batches',()=>{
 assert.throws(()=>mapCurationFile([['a','b','c']],{...defaultMapping,meaning:0},false));
 assert.throws(()=>mapCurationFile([['a','b','c\nd']],defaultMapping,false));
 assert.throws(()=>mapCurationFile([['a','b','c'],['d','e','f']],defaultMapping,false,1));
});

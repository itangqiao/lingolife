import test from 'node:test';
import assert from 'node:assert/strict';
import { filterQualityRows,qualityFilters } from '../src/features/curation/model/curation-quality-filter.ts';
const row=(index,...codes)=>({index,wordId:'w'+index,issues:codes.map(code=>({code,message:code}))});
const rows=[row(0,'existing','missing-example'),row(1,'archived'),row(2,'near-duplicate','gloss-group'),row(3),row(4,'example-format'),row(5,'unknown')];
const indices=filter=>filterQualityRows(rows,filter).map(row=>row.index);
test('filters preserve source indices, count a row once and include archived duplicates',()=>{
 assert.deepEqual(indices('all'),[0,1,2,3,4,5]);
 assert.deepEqual(indices('flagged'),[0,1,2,4,5]);
 assert.deepEqual(indices('clean'),[3]);
 assert.deepEqual(indices('duplicates'),[0,1]);
 assert.deepEqual(indices('missing-example'),[0]);
 assert.deepEqual(indices('near-duplicate'),[2]);
 assert.deepEqual(indices('gloss-group'),[2]);
 assert.deepEqual(indices('example-format'),[4]);
});
test('empty reports have zero rows for every filter',()=>{
 for(const {value} of qualityFilters)assert.deepEqual(filterQualityRows([],value),[]);
});

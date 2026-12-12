import test from 'node:test';
import assert from 'node:assert/strict';
import { curationBatchItems } from './curation-history';
const item=(wordId:string)=>({wordId,part:'n.',meaning:'记录',example:'',fingerprint:'same'});
test('history matches actual created IDs by word and fingerprint and records duplicates',()=>{
 const rows=curationBatchItems([item('a'),item('b')],[{id:'sense-b',wordId:'b',fingerprint:'same'}],new Map([['a','record'],['b','recording']]));
 assert.deepEqual(rows.map(r=>[r.wordText,r.senseId,r.outcome]),[['record',null,'duplicate'],['recording','sense-b','created']]);
});
test('history rejects missing word snapshots and unmatched created records',()=>{
 assert.throws(()=>curationBatchItems([item('a')],[],new Map()));
 assert.throws(()=>curationBatchItems([item('a')],[{id:'s',wordId:'b',fingerprint:'same'}],new Map([['a','record']])));
});

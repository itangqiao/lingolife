import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRecognitionRound} from './collocation-recognition-rules';
const record=()=>({version:1,id:'d987bd60-d1d6-4c72-93e9-09b68b678add',startedAt:'2026-12-11T01:00:00.000Z',finishedAt:'2026-12-11T01:02:00.000Z',items:[{id:'card-a',version:2,known:true},{id:'card-b',version:0,known:false}]});
test('canonical request ignores untrusted snapshot fields and normalizes UUID',()=>{
 const r=record();
 assert.deepEqual(parseRecognitionRound({...r,id:r.id.toUpperCase(),items:r.items.map(i=>({...i,phrase:'fake',mastery:'ACTIVE'}))}),r);
});
test('invalid times, partial metadata, duplicate ids and unsupported versions are rejected',()=>{
 const r=record();
 for(const invalid of [null,[],{}, {...r,version:2},{...r,id:'bad'},{...r,startedAt:r.finishedAt,finishedAt:r.startedAt},{...r,finishedAt:'2026-02-30T01:00:00.000Z'},{...r,items:[]},{...r,items:Array(11).fill(r.items[0])},{...r,items:[r.items[0],r.items[0]]},{...r,items:[{id:'bad\n',version:0,known:true}]},{...r,items:[{id:'a',version:2147483648,known:true}]},{...r,items:[{id:'a',version:0,known:'true'}]}])assert.equal(parseRecognitionRound(invalid),null);
});

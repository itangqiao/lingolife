import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabularyTransfer,type TransferObservation} from './vocabulary-transfer';
const now=new Date('2026-12-10T02:00:00Z');
const word=(id:string)=>({id,text:id,meaning:'义',mastery:'PASSIVE'});
const obs=(wordId:string,kind:string,at:string,count=1):TransferObservation=>({wordId,kind,count,last:new Date(at)});
test('ordered evidence requires a later understanding and later user output after the latest promotion',()=>{
 const rows=vocabularyTransfer([word('a'),word('b')],[obs('a','promotion','2026-12-01'),obs('a','reading_understood','2026-12-02'),obs('a','chat_used','2026-12-03'),obs('b','promotion','2026-12-03'),obs('b','reading_understood','2026-12-02'),obs('b','chat_used','2026-12-04')],now);
 assert.equal(rows.find(r=>r.id==='a')?.stage,'ordered');assert.equal(rows.find(r=>r.id==='b')?.stage,'needsContext');
 assert.deepEqual(rows.find(r=>r.id==='a')?.scenes,['reading','chat']);
});
test('model replies and lookups are not self-reported understanding or user output',()=>{
 const [row]=vocabularyTransfer([word('a')],[obs('a','promotion','2026-12-01'),obs('a','reading_lookup','2026-12-02'),obs('a','chat_seen','2026-12-03')],now);
 assert.equal(row.stage,'needsContext');assert.deepEqual(row.scenes,['reading']);assert.equal(row.outputAt,null);assert.equal(row.understoodAt,null);
});
test('output before understanding leaves later output evidence missing, and a new miss is flagged',()=>{
 const [row]=vocabularyTransfer([word('a')],[obs('a','promotion','2026-12-01'),obs('a','story_used','2026-12-02'),obs('a','recall_success','2026-12-03'),obs('a','story_recall_missed','2026-12-04')],now);
 assert.equal(row.stage,'needsOutput');assert.equal(row.recallRisk,true);assert.deepEqual(row.scenes,['story']);
});
test('unknown, old, future and empty observations do not create evidence; no promotion stays separate',()=>{
 const rows=vocabularyTransfer([word('a'),word('b'),word('c')],[obs('a','chat_used','2026-08-01'),obs('a','promotion','2026-12-11'),obs('b','unknown','2026-12-01'),obs('b','chat_used','2026-12-01',0),obs('c','life_used','2026-12-01')],now);
 assert.deepEqual(rows.map(r=>[r.id,r.stage,r.scenes]),[['c','noPromotion',['life']]]);
});

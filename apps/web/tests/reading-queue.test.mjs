import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeQueue,queueStatus,selfReport} from '../src/features/reading/model/reading-queue.ts';
const createdAt='2026-12-10T00:00:00.000Z',later='2026-12-10T01:00:00.000Z';
const row=(kind,id)=>({kind,id,title:id,level:'B1',tokens:100,coverage:95,added:4,selfReportedAt:null});
const base={version:1,id:'q',createdAt,budget:300,minutes:null,rows:[row('lab','same'),row('document','same')]};
test('local queue restores and rejects corrupt or over-budget data',()=>{
 assert.deepEqual(decodeQueue(JSON.stringify(base)),base);assert.equal(decodeQueue(null),null);
 assert.throws(()=>decodeQueue('{'));assert.throws(()=>decodeQueue(JSON.stringify({...base,budget:100})));
 assert.throws(()=>decodeQueue(JSON.stringify({...base,rows:[row('lab','a'),row('lab','a')]})));
});
test('database evidence uses source identity and plan creation boundary',()=>{
 const evidence=(kind,at)=>({kind,id:'same',source:kind,at,seconds:null,correct:null,total:null});
 assert.deepEqual(queueStatus(base,[evidence('lab',createdAt),evidence('document',later)]).map(x=>x.status),['pending','recorded']);
});
test('self report stays distinct from server evidence and cannot complete lab',()=>{
 const q=selfReport(base,'document','same',later);
 assert.deepEqual(queueStatus(q,[]).map(x=>x.status),['pending','self']);
 assert.throws(()=>selfReport(q,'lab','same',later));
 assert.equal(queueStatus(selfReport(q,'document','same',null),[])[1].status,'pending');
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { inspectCurationQuality } from './curation-quality';
const word={id:'w',text:'record',personalSenses:[{part:'n.',meaning:'记录；档案',archivedAt:null},{part:'v.',meaning:'录制',archivedAt:new Date()}]};
const row=(part:string,meaning:string,example:string)=>({wordId:'w',part,meaning,example});
test('curation preview distinguishes active and archived exact duplicates and normalizes only advisory matches',()=>{
 const r=inspectCurationQuality([row('n.','记录；档案','I keep a record.'),row('v.','录制',''),row('N.','记录, 档案','I keep a record.')],[word]);
 assert.deepEqual(r.rows.map(r=>r.issues.map(i=>i.code)),[['existing'],['archived','missing-example'],['near-duplicate']]);
 assert.equal(r.summary.existing,2);assert.equal(r.summary.flagged,3);
});
test('curation preview checks explicit target context and gloss group heuristics',()=>{
 const r=inspectCurationQuality([row('n.','记录；资料；档案','record'),row('v.','记下','I recorded it.'),row('n.','唱片','I bought a record.')],[word]);
 assert.deepEqual(r.rows.map(r=>r.issues.map(i=>i.code)),[['gloss-group','example-format'],['example-format'],[]]);
 assert.equal(r.summary.exampleFormat,2);
 assert.throws(()=>inspectCurationQuality([row('v.','录制','')],[]),/词库/);
});

test('preview classifies normalized existing and archived senses as skipped',()=>{
 const r=inspectCurationQuality([row('Ｎ．','记录;档案','I keep a record.'),row('Ｖ．','录制','')],[word]);
 assert.deepEqual(r.rows.map(r=>r.issues.map(i=>i.code)),[['existing'],['archived','missing-example']]);
});

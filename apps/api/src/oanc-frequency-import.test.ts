import assert from 'node:assert/strict';
import test from 'node:test';
import { parseOancWritten } from './oanc-frequency-import';
import { parseFrequencyQuery } from './frequency-queue';
const header='lemma,pos,count,per_million,genres_present,n_magazine,n_academic,n_travel,n_government,n_fiction,n_letters';
function row(lemma:string,pos:string,count:number){return [lemma,pos,count,count/4,1,count,0,0,0,0,0].join(',');}
const csv=(...rows:string[])=>[header,...rows].join('\n');
test('aggregates lemma across POS, retains details, excludes invalid learner tokens and ranks ties deterministically',()=>{
 const data=parseOancWritten(csv(row('record','NOUN',10),row('record','VERB',20),row('book','NOUN',30),row('123','NUM',99),row('look','VERB',5)),3);
 assert.equal(data.sourceRows,5);assert.equal(data.eligibleLemmas,3);
 assert.deepEqual(data.ranked.map(r=>r.lexemeKey),['book','record','look']);
 assert.equal(data.ranked[1].count,30);assert.equal(data.ranked[1].perMillion,7.5);
 assert.deepEqual(data.ranked[1].details.map(d=>d.pos),['NOUN','VERB']);
 assert.equal(data.ranked[1].details[1].genres.magazine,20);
});
test('rejects duplicate normalized lemma/POS and invalid source rows',()=>{
 assert.throws(()=>parseOancWritten(csv(row('Book','NOUN',10),row('book','NOUN',20)),1),/Duplicate/);
 assert.throws(()=>parseOancWritten(csv(row('book','NOUN',2)),1),/low-count/);
 assert.throws(()=>parseOancWritten(csv(row('book','NOUN',10)),2),/Insufficient/);
 assert.throws(()=>parseOancWritten('wrong,header\nbook,1',1),/header/);
});
test('validates bounded queue query and requires explicit snapshot',()=>{
 assert.deepEqual(parseFrequencyQuery({snapshotId:'oanc-written-v1-abcd'}),{snapshotId:'oanc-written-v1-abcd',band:1,page:1,mode:'ready'});
 assert.equal(parseFrequencyQuery({snapshotId:'test',band:'10',mode:'all'}).band,10);
 assert.throws(()=>parseFrequencyQuery({snapshotId:'test',band:'11'}));
 assert.throws(()=>parseFrequencyQuery({snapshotId:'test',mode:'known'}));
 assert.throws(()=>parseFrequencyQuery({}));
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { parseFrequencySnapshot, planFrequencyBanks } from './frequency-wordlist-import';

function fixture(){
 return {format:'lingolife-wordfreq-en-v1',version:'3.1.1',wordlist:'large',filter:'ascii-lowercase-letters',rows:Array.from({length:10000},(_,i)=>({word:'test'+[i%26,Math.floor(i/26)%26,Math.floor(i/676)%26].map(n=>String.fromCharCode(97+n)).join(''),rank:i+1,sourceRank:i+1,zipf:5}))};
}
test('builds ten disjoint thousand-form bands and stable snapshot names',()=>{
 const data=fixture(),plan=planFrequencyBanks(data);
 assert.equal(plan.banks.length,10);
 assert.ok(plan.banks.every(b=>b.words.length===1000));
 assert.equal(new Set(plan.banks.flatMap(b=>b.words)).size,10000);
 assert.equal(plan.banks[0].words[0],data.rows[0].word);
 assert.equal(plan.banks[9].words[999],data.rows[9999].word);
 assert.equal(plan.snapshot,planFrequencyBanks(JSON.parse(JSON.stringify(data))).snapshot);
 data.rows[0].zipf=6;
 assert.notEqual(plan.snapshot,planFrequencyBanks(data).snapshot);
});
test('rejects duplicates, incorrect ranks, wrong source, malformed tokens and incomplete imports',()=>{
 const duplicate=fixture();duplicate.rows[1].word=duplicate.rows[0].word;assert.throws(()=>parseFrequencySnapshot(duplicate));
 const rank=fixture();rank.rows[0].rank=2;assert.throws(()=>parseFrequencySnapshot(rank));
 const sourceRank=fixture();sourceRank.rows[1].sourceRank=1;assert.throws(()=>parseFrequencySnapshot(sourceRank));
 const version=fixture();version.version='latest';assert.throws(()=>parseFrequencySnapshot(version));
 const token=fixture();token.rows[0].word='bad token';assert.throws(()=>parseFrequencySnapshot(token));
 const short=fixture();short.rows.pop();assert.throws(()=>parseFrequencySnapshot(short));
 const zipf=fixture();zipf.rows[0].zipf=NaN;assert.throws(()=>parseFrequencySnapshot(zipf));
});

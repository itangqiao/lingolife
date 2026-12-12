import assert from 'node:assert/strict';
import test from 'node:test';
import { bootstrapArgs } from './breadth-bootstrap';
import { prepareBreadthFiles, verifyBreadthFiles } from './verify-breadth-data';
function fixture(){
 const written=Buffer.from(['lemma,pos,count,per_million,genres_present,n_magazine,n_academic,n_travel,n_government,n_fiction,n_letters',...Array.from({length:10000},(_,i)=>{
  let n=i;let key='';for(let j=0;j<3;j++){key=String.fromCharCode(97+n%26)+key;n=Math.floor(n/26)}
  return 'zzfixture'+key+',NOUN,3,0.1,1,3,0,0,0,0,0';
 })].join('\n'));
 const spoken=Buffer.from('word,count,per_million\nzzfixtureaaa,10,1\nzzfixtureother,3,0.3');
 const collocations=Buffer.from(JSON.stringify({meta:{source:'Open American National Corpus (OANC), https://anc.org/data/oanc/',min_joint_count:3,min_head_frequency:25,tokens_counted:1000,measure:'logDice'},entries:{zzfixtureaaa:{NOUN:{freq:30,verb:[['zzfixtureother',5,8]]}}}}));
 const dictionary=Buffer.from('word,phonetic,definition,translation,pos,exchange\nzzfixtureaaa,,fixture,n. 测试,n:100,\nzzfixtureother,,fixture,n. '+('长'.repeat(2001))+',n:100,\nzzfixtureexisting,,fixture,n. 已有,n:100,');
 return [written,spoken,collocations,dictionary] as const;
}
test('bootstrap defaults to offline preview and requires the exact apply flag',()=>{
 assert.deepEqual(bootstrapArgs(['a','b','c','d']),{files:['a','b','c','d'],apply:false});
 assert.equal(bootstrapArgs(['a','b','c','d','--apply']).apply,true);
 assert.throws(()=>bootstrapArgs(['a','b','c','d','--force']));
});
test('preflight validates all sources and distinguishes dictionary coverage from fillable Chinese',()=>{
 const files=fixture(),preview=verifyBreadthFiles(...files);
 assert.equal(preview.written.ranked,10000);
 assert.equal(preview.dictionary.targetCount,10001);
 assert.equal(preview.spoken.withChinese,2);assert.equal(preview.spoken.fillableChinese,1);
 const plan=prepareBreadthFiles(...files,['zzfixtureexisting']);
 assert.equal(plan.summary.dictionary.matched,3);assert.equal(plan.summary.dictionary.targetCount,10002);
 assert.throws(()=>prepareBreadthFiles(files[0],files[1],files[2],Buffer.from('bad csv')));
});

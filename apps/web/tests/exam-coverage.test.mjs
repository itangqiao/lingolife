import examSources from '../../../packages/contracts/exam-sources.json' with { type: 'json' };
import test from 'node:test';
import assert from 'node:assert/strict';
import { examCoverage, examBankInfo } from '../src/features/vocabulary/model/vocabulary-tags.ts';
const words=[
 {id:'shared',mastery:'PASSIVE',meaning:'共同'},
 {id:'g',mastery:'NEW',meaning:''},
 {id:'i',mastery:'ACTIVE',meaning:'理解'},
 {id:'custom',mastery:'LEARNING',meaning:'使用'}
];
const banks=[
 {id:'g1',name:'2025考研英语词汇红宝书 [73ce883afe530fe5dfe1804fd146c19cefad7351]',words:[{id:'shared'},{id:'g'},{id:'g'}]},
 {id:'g2',name:'2025考研英语词汇的逻辑',words:[{id:'shared'},{id:'g'}]},
 {id:'i1',name:'7天搞定雅思高频核心词',words:[{id:'shared'},{id:'i'}]},
 {id:'i2',name:'IELTS personal list',words:[{id:'custom'}]},
 {id:'group',name:'雅思考研 · 共同词汇',words:[{id:'shared'}]},
 {id:'unrelated',name:'我的生词',words:[{id:'other'}]}
];
test('deduplicate exam memberships, intersection and union by word ID',()=>{
 const result=examCoverage(banks,words);
 assert.deepEqual(result.rows.map(r=>[r.total,r.known,r.fresh,r.percent]),[[3,3,0,100],[2,1,1,50],[1,1,0,100]]);
 assert.equal(result.combined.total,4);
 assert.equal(result.combined.known,3);
 assert.equal(result.combined.percent,75);
 assert.equal(result.combined.missingMeaning,1);
 assert.equal(result.combined.active,1);
});
test('retain original-source, derived, and custom classifications',()=>{
 const result=examCoverage(banks,words);
 assert.equal(result.sources.length,5);
 assert.equal(result.sources.find(s=>s.key==='bank:g1').kind,'source');
 assert.equal(result.sources.find(s=>s.key==='bank:g1').total,2);
 assert.equal(result.sources.find(s=>s.key==='bank:i2').kind,'custom');
 assert.equal(result.sources.find(s=>s.key==='bank:group').kind,'group');
 assert.equal(examBankInfo('constructor').source,undefined);
});
test('missing or invalid mastery records do not silently become new words',()=>{
 const result=examCoverage(banks,[...words.filter(w=>w.id!=='g'),{id:'g',mastery:'UNKNOWN',meaning:''}]);
 assert.equal(result.combined.unavailable,1);
 assert.equal(result.combined.fresh,0);
 assert.equal(result.combined.percent,null);
 assert.equal(examCoverage(banks,words.filter(w=>w.id!=='g')).combined.unavailable,1);
});
test('empty or missing sources have no fabricated percentage',()=>{
 assert.equal(examCoverage([],[]).combined.percent,null);
 const empty=examCoverage([{id:'e',name:'雅思空词库',words:[]}],[]);
 assert.equal(empty.sources.length,1);
 assert.equal(empty.sources[0].percent,null);
 assert.equal(empty.rows[0].total,0);
});

test('title alone and a different snapshot keep the exam category but not pinned provenance',()=>{
 const title='7天搞定雅思高频核心词';
 const pinned=title+' [d7bbd7f13d5d0442d6bd324062955a10f1b5ae6a]';
 const result=examCoverage([title,title+' ['+'b'.repeat(40)+']',pinned].map((name,i)=>({name,id:String(i),words:[{id:'shared'}]})),words);
 assert.deepEqual(result.sources.map(s=>[s.key,s.kind,s.label]).sort(),[
  ['bank:0','custom','自定义 · '+title],['bank:1','custom','未核验 · '+title],['bank:2','source',title]
 ]);
 assert.equal(result.rows.find(r=>r.key==='exam:雅思').total,1);
 assert.equal(result.combined.known,1);
});

test('each shared exam source has a display label only for its full pinned snapshot', () => {
  assert.equal(new Set(examSources.map(row => row.id)).size, examSources.length);
  for (const { title, sha, exam } of examSources) {
    const info = examBankInfo(title + ' [' + sha + ']');
    assert.ok(info.source?.label);
    assert.equal(info.source.exam, exam === 'graduate' ? '考研' : '雅思');
    assert.equal(examBankInfo(title).source, undefined);
    assert.equal(examBankInfo(title + ' [' + sha.slice(0, 8) + ']').source, undefined);
    assert.equal(examBankInfo(title + ' [' + '0'.repeat(40) + ']').source, undefined);
  }
});

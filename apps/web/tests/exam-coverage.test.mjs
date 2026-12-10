import test from 'node:test';
import assert from 'node:assert/strict';
import { examCoverage, examBankInfo } from '../src/vocabulary-tags.ts';
const words=[
 {id:'shared',mastery:'PASSIVE',meaning:'共同'},
 {id:'g',mastery:'NEW',meaning:''},
 {id:'i',mastery:'ACTIVE',meaning:'理解'},
 {id:'custom',mastery:'LEARNING',meaning:'使用'}
];
const banks=[
 {id:'g1',name:'2025考研英语词汇红宝书 ['+'a'.repeat(40)+']',words:[{id:'shared'},{id:'g'},{id:'g'}]},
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

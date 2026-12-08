import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVocabularyTags, bankLabel } from '../src/vocabulary-tags.ts';
test('all actual source memberships are retained and both exam tags coexist',()=>{
 const id='shared', words=[{id},{id:'grad-only'}];
 const tags=buildVocabularyTags([
  {id:'g1',name:'2025考研英语词汇红宝书 ['+'a'.repeat(40)+']',words},
  {id:'g2',name:'2025考研英语词汇的逻辑',words:[{id}]},
  {id:'i1',name:'7天搞定雅思高频核心词',words:[{id}]},
  {id:'u1',name:'我的生词',words:[{id}]}
 ]);
 assert.deepEqual(new Set(tags.get(id).map(t=>t.key)),new Set(['exam:雅思','exam:考研','bank:g1','bank:g2','bank:i1','bank:u1']));
 assert.equal(tags.get('grad-only').some(t=>t.key==='exam:雅思'),false);
 assert.equal(tags.has('unlinked'),false);
 assert.equal(tags.get(id).find(t=>t.key==='bank:g1').label,'红宝书 2025');
 assert.equal(bankLabel('我的词库 [2025]'),'我的词库 [2025]');
});

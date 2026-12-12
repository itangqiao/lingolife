import test from 'node:test';
import assert from 'node:assert/strict';
import { buildVocabularyTags, bankLabel, collectionPriority, hasMeaning } from '../src/features/vocabulary/model/vocabulary-tags.ts';
test('all actual source memberships are retained and both exam tags coexist',()=>{
 const id='shared', words=[{id},{id:'grad-only'}];
 const tags=buildVocabularyTags([
  {id:'g1',name:'2025考研英语词汇红宝书 [73ce883afe530fe5dfe1804fd146c19cefad7351]',words},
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

test('declared exam banks receive additive tags without inventing textbook provenance',()=>{
 const words=[{id:'shared'}];
 const tags=buildVocabularyTags([{id:'old',name:'考研红宝书2024(1)',words},{id:'personal',name:'IELTS personal list',words},{id:'other',name:'constructor',words}]).get('shared');
 assert.ok(tags.some(t=>t.key==='exam:雅思'));
 assert.ok(tags.some(t=>t.key==='exam:考研'));
 assert.equal(tags.filter(t=>t.kind==='source').length,0);
 assert.equal(collectionPriority(tags),50);
});
test('core collection outranks ordinary overlap; blank glosses are not ready',()=>{
 const words=[{id:'core'}];
 const tags=buildVocabularyTags([{id:'both',name:'雅思考研 · 双侧多源核心',words}]).get('core');
 assert.ok(collectionPriority(tags)>50);
 assert.equal(hasMeaning({meaning:'  \n  '}),false);
 assert.equal(hasMeaning({meaning:'处理'}),true);
});

test('only pinned membership contributes a textbook bonus, without merging same-title banks',()=>{
 const title='2025考研英语词汇红宝书';
 const tags=buildVocabularyTags([title,title+' ['+'a'.repeat(40)+']',title+' [73ce883afe530fe5dfe1804fd146c19cefad7351]']
  .map((name,i)=>({name,id:String(i),words:[{id:'shared'},{id:String(i)}]})));
 assert.deepEqual(['0','1','2','shared'].map(id=>collectionPriority(tags.get(id))),[0,0,1,1]);
 assert.deepEqual(tags.get('shared').map(t=>t.key).sort(),['bank:0','bank:1','bank:2','exam:考研']);
 assert.equal(tags.get('shared').filter(t=>t.kind==='source').length,1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeDraftCache, upsertDraft, restoreDraft, remainingAfterSave } from '../src/curation-drafts.ts';
const draft=(meaning,selected=false)=>({part:'n.',meaning,example:'',selected});
const entry=(bankId,wordId,drafts,text='record')=>({bankId,wordId,text,drafts});
test('draft cache isolates banks and words, replaces a single entry and supports deletion',()=>{
  const a=entry('a','w',[draft('记录')]),b=entry('b','w',[draft('唱片')]),c=entry('a','x',[draft('书')]);
  let entries=[a,b,c];
  entries=upsertDraft(entries,entry('a','w',[draft('新释义',true)]));
  assert.deepEqual(entries,[b,c,entry('a','w',[draft('新释义',true)])]);
  assert.deepEqual(upsertDraft(entries,entry('a','w',[])),[b,c]);
  assert.deepEqual(decodeDraftCache(JSON.stringify(entries)),entries);
});
test('invalid cache is rejected instead of silently erasing drafts',()=>{
  assert.deepEqual(decodeDraftCache(null),[]);
  for(const raw of ['{}','invalid','[{"bankId":"a"}]'])assert.throws(()=>decodeDraftCache(raw));
});
test('restoring a renamed word retains draft content but clears selection',()=>{
  const cached=entry('a','w',[draft('记录',true)]);
  assert.deepEqual(restoreDraft(cached,'record'),[draft('记录',true)]);
  assert.deepEqual(restoreDraft(cached,'recorded'),[draft('记录')]);
  assert.equal(cached.drafts[0].selected,true);
});
test('successful partial saves remove only selected drafts',()=>{
  assert.deepEqual(remainingAfterSave([draft('记录',true),draft('唱片'),draft('档案',true)]),[draft('唱片')]);
  assert.deepEqual(remainingAfterSave([draft('记录',true)]),[]);
});

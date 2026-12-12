import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeDraftCache, upsertDraft, restoreDraft, remainingAfterSave } from '../src/features/curation/model/curation-drafts.ts';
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

import { selectedBankDrafts,countInvalidSelection } from '../src/features/curation/model/curation-drafts.ts';
test('cross-page selection includes only the current bank and preserves cached word identity',()=>{
 const d={part:' n. ',meaning:' 书 ',example:' example ',selected:true};
 const rows=[{bankId:'a',wordId:'w1',text:'book',drafts:[d,{...d,selected:false}]},{bankId:'a',wordId:'w2',text:'record',drafts:[d]},{bankId:'b',wordId:'w1',text:'book',drafts:[d]}];
 const selected=selectedBankDrafts(rows,'a');
 assert.deepEqual(selected.map(x=>[x.wordId,x.expectedText,x.part,x.meaning]),[['w1','book','n.','书'],['w2','record','n.','书']]);
 assert.equal(countInvalidSelection(selected),0);
 assert.equal(countInvalidSelection([...selected,selected[0],{...selected[1],meaning:''}]),2);
});

import { selectedDraftRows, deselectDraftAt } from '../src/features/curation/model/curation-drafts.ts';
test('selection manager lists individual selected rows across pages without mixing banks',()=>{
  const rows=[entry('a','w1',[draft('书',true),draft('记录'),draft('档案',true)],'book'),entry('b','w1',[draft('其他',true)]),entry('a','w2',[draft('唱片',true)])];
  assert.deepEqual(selectedDraftRows(rows,'a').map(row=>[row.entry.wordId,row.index,row.draft.meaning]),[['w1',0,'书'],['w1',2,'档案'],['w2',0,'唱片']]);
});
test('individual deselection preserves other drafts and refuses stale rows',()=>{
  const rows=[draft('记录',true),draft('唱片',true),draft('档案')];
  const next=deselectDraftAt(rows,1,rows[1]);
  assert.deepEqual(next,[draft('记录',true),draft('唱片'),draft('档案')]);
  assert.equal(rows[1].selected,true);
  assert.equal(deselectDraftAt(rows,0,rows[1]),null);
  assert.equal(deselectDraftAt(rows,1,{...rows[1],example:'old'}),null);
  assert.equal(deselectDraftAt(next,1,rows[1]),null);
  assert.equal(deselectDraftAt(rows,99,rows[0]),null);
});

import {planDraftPaste,stageStudioCards} from '../src/features/curation/model/curation-drafts.ts';
test('card handoff filters normalized duplicates while retaining distinct senses',()=>{
 const targets=[{wordId:'w',text:'plan',existing:[{part:'n.',meaning:'计划'}],drafts:[{part:'v.',meaning:'安排  时间',example:'',selected:false}]}];
 const raw=['plan\tＮ．\t计划','plan\tV.\t安排 时间','plan\tn.\t方案','plan\tN.\t方案','plan\tv.\t计划','Plan\tn.\t方案'].join('\n');
 const result=planDraftPaste(raw,targets);
 assert.deepEqual(result.rows.map(r=>r.line),[3,5]);
 assert.deepEqual(result.issues.filter(i=>i.kind==='duplicate').map(i=>i.line),[1,2,4]);
 assert.equal(result.issues[3].line,6);
 assert.equal(countInvalidSelection([{wordId:'w',expectedText:'plan',part:'n.',meaning:'方案',example:''},{wordId:'w',expectedText:'plan',part:'Ｎ．',meaning:'方案',example:''}]),1);
 assert.throws(()=>stageStudioCards([], 'a',targets,raw,[1],true));
});

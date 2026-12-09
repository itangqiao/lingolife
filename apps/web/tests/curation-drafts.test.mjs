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

import { selectedBankDrafts,countInvalidSelection } from '../src/curation-drafts.ts';
test('cross-page selection includes only the current bank and preserves cached word identity',()=>{
 const d={part:' n. ',meaning:' 书 ',example:' example ',selected:true};
 const rows=[{bankId:'a',wordId:'w1',text:'book',drafts:[d,{...d,selected:false}]},{bankId:'a',wordId:'w2',text:'record',drafts:[d]},{bankId:'b',wordId:'w1',text:'book',drafts:[d]}];
 const selected=selectedBankDrafts(rows,'a');
 assert.deepEqual(selected.map(x=>[x.wordId,x.expectedText,x.part,x.meaning]),[['w1','book','n.','书'],['w2','record','n.','书']]);
 assert.equal(countInvalidSelection(selected),0);
 assert.equal(countInvalidSelection([...selected,selected[0],{...selected[1],meaning:''}]),2);
});

import { planDraftPaste, appendPastedDrafts } from '../src/curation-drafts.ts';
test('TSV paste matches exact page words and detects duplicate, invalid and ambiguous rows',()=>{
 const targets=[{wordId:'1',text:'book',drafts:[draft('书')],existing:[{part:'v.',meaning:'预订'}]},{wordId:'2',text:'record',drafts:[],existing:[]},{wordId:'3',text:'record',drafts:[],existing:[]}];
 const plan=planDraftPaste('\uFEFFbook\tn.\t书\r\nbook\tv.\t预订\r\nbook\tn.\t账簿\tOpen the book.\r\nbook\tn.\t账簿\r\nBook\tn.\t书\r\nrecord\tn.\t记录\r\nbook\t\t缺词性',targets);
 assert.deepEqual(plan.rows.map(r=>[r.line,r.wordId,r.draft.meaning,r.draft.selected]),[[3,'1','账簿',false]]);
 assert.deepEqual(plan.issues.map(r=>r.line),[1,2,4,5,6,7]);
 assert.equal(plan.overflow,false);
});
test('TSV accepts optional examples, rejects overlong fields and refuses oversized batches',()=>{
 const targets=[{wordId:'1',text:'book',drafts:[],existing:[]}];
 assert.equal(planDraftPaste('book\tn.\t书',targets).rows[0].draft.example,'');
 assert.equal(planDraftPaste('book\tn.\t'+'x'.repeat(2001),targets).issues.length,1);
 assert.equal(planDraftPaste('book\tn.\t书\nbook\tv.\t预订',targets,1).overflow,true);
 assert.equal(planDraftPaste('book\tn.\t书\textra\tbad',targets).rows.length,0);
});
test('appending pasted drafts preserves existing content and selection and removes only blank placeholders',()=>{
 const empty={part:'',meaning:'',example:'',selected:false}, existing=draft('记录',true), incoming=draft('唱片',true);
 assert.deepEqual(appendPastedDrafts([empty,existing],[incoming]),[existing,draft('唱片')]);
 assert.equal(incoming.selected,true);
});

import { pasteHeadwords, mergePasteTargets } from '../src/curation-drafts.ts';
test('whole-bank lookup uses unique literal headwords and enforces bounds',()=>{
 assert.deepEqual(pasteHeadwords('\uFEFFbook\tn.\t书\r\nbook\tv.\t预订\nBook\tn.\t书\n\tx\ty\n'+'x'.repeat(201)+'\tn.\t义'),['book','Book']);
 assert.deepEqual(pasteHeadwords('a\tn.\t甲\nb\tn.\t乙',1),[]);
});
test('lookup merges off-page drafts from the selected bank and clears selection for renamed words',()=>{
 const found=[{wordId:'w1',text:'book',existing:[]},{wordId:'w2',text:'recorded',existing:[{part:'n.',meaning:'旧义'}]}];
 const cache=[entry('a','w1',[draft('书')],'book'),entry('a','w2',[draft('记录',true)],'record'),entry('b','w2',[draft('他库')],'recorded')];
 const targets=mergePasteTargets(found,cache,'a',[{wordId:'w1',text:'book',drafts:[draft('本页编辑',true)],existing:[]}]);
 assert.deepEqual(targets.map(t=>t.drafts),[[draft('本页编辑',true)],[draft('记录')]]);
 const plan=planDraftPaste('recorded\tn.\t旧义\nrecorded\tv.\t录制',targets);
 assert.equal(plan.rows[0].wordId,'w2');assert.equal(plan.issues.length,1);
});

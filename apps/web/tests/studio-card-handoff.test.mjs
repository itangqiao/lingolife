import test from 'node:test';
import assert from 'node:assert/strict';
import {stageStudioCards,updateCurrentDraft,planDraftPaste,mergePasteTargets,pasteHeadwords} from '../src/features/curation/model/curation-drafts.ts';
const targets=[{wordId:'w',text:'book',existing:[{part:'v.',meaning:'预订'}]}];
const raw='book\tn.\t书\tRead a book.\nbook\tv.\t预订\nBook\tn.\t书';
test('exact match and dedupe include archived or existing senses',()=>{
 assert.deepEqual(pasteHeadwords(raw),['book','Book']);
 const plan=planDraftPaste(raw,mergePasteTargets(targets,[],'a',[]));
 assert.deepEqual(plan.rows.map(r=>r.line),[1]);assert.deepEqual(plan.issues.map(r=>r.line),[2,3]);
});
test('handoff stages only approved rows and preserves other banks and split metadata',()=>{
 const entries=[{bankId:'a',wordId:'w',text:'book',drafts:[{part:'n.',meaning:'账簿',example:'',selected:false,splitParent:true}]},{bankId:'b',wordId:'w',text:'book',drafts:[{part:'n.',meaning:'他库',example:'',selected:true}]}];
 const next=stageStudioCards(entries,'a',targets,raw,[1],true);
 assert.equal(next.staged,1);assert.equal(entries[0].drafts.length,1);
 assert.equal(next.entries.find(e=>e.bankId==='a').drafts[0].splitParent,true);
 assert.equal(next.entries.find(e=>e.bankId==='a').drafts[1].selected,true);
 assert.deepEqual(next.entries.find(e=>e.bankId==='b'),entries[1]);
 assert.throws(()=>stageStudioCards(entries,'a',targets,raw,[2],false));
 assert.throws(()=>stageStudioCards(next.entries,'a',targets,raw,[1],false));
});
test('selected batch cap preserves draft-only option',()=>{
 const entries=Array.from({length:100},(_,i)=>({bankId:'a',wordId:'x'+i,text:'x'+i,drafts:[{part:'n.',meaning:'词',example:'',selected:true}]}));
 assert.throws(()=>stageStudioCards(entries,'a',targets,raw,[1],true));
 assert.equal(stageStudioCards(entries,'a',targets,raw,[1],false).entries.find(e=>e.wordId==='w').drafts[0].selected,false);
});

test('an older same-word editor cannot erase a newly handed-off row',()=>{
 const draft={part:'n.',meaning:'旧释义',example:'',selected:false};
 const original=[{bankId:'a',wordId:'w',text:'book',drafts:[draft]}];
 const handedOff=stageStudioCards(original,'a',targets,raw,[1],false).entries;
 const edit={...original[0],drafts:[{...draft,meaning:'改后的旧释义'}]};
 assert.equal(updateCurrentDraft(handedOff,original,edit),null);
 const latest=handedOff[0];
 const safe=updateCurrentDraft(handedOff,handedOff,{...latest,drafts:[edit.drafts[0],latest.drafts[1]]});
 assert.deepEqual(safe[0].drafts.map(row=>row.meaning),['改后的旧释义','书']);
 const other={bankId:'b',wordId:'w',text:'book',drafts:[draft]};
 assert.equal(updateCurrentDraft(handedOff,original,other).length,2);
});

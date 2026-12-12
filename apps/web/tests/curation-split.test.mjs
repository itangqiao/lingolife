import test from 'node:test';
import assert from 'node:assert/strict';
import { splitGloss,stageSplitDrafts } from '../src/features/curation/model/curation-split.ts';
test('split only top-level separators and preserve annotations and commas',()=>{
 assert.deepEqual(splitGloss('记录（书面；正式）；唱片, 光盘\n档案'),['记录（书面；正式）','唱片, 光盘','档案']);
 assert.deepEqual(splitGloss('“甲；乙”；丙'),['“甲；乙”','丙']);
 assert.deepEqual(splitGloss('甲；甲；乙'),['甲','乙']);
 for(const value of ['甲（乙；丙','甲；乙）','甲,乙','甲；甲','"甲；乙',Array.from({length:13},(_,i)=>String(i)).join('；')])assert.deepEqual(splitGloss(value),[]);
});
test('stage split preserves original and its example, excludes existing pairs and never preselects children',()=>{
 const original={part:' n. ',meaning:'记录；唱片；档案',example:'Keep a record.',selected:true};
 const another={part:'n.',meaning:'档案',example:'',selected:true};
 const result=stageSplitDrafts([original,another],0,[{part:'n.',meaning:'唱片'}]);
 assert.equal(result.added,1);
 assert.deepEqual(result.drafts,[{...original,selected:false,splitParent:true},another,{part:'n.',meaning:'记录',example:'',selected:false}]);
 assert.equal(original.selected,true);
 assert.equal(stageSplitDrafts(result.drafts,0,[]).added,0);
 assert.equal(stageSplitDrafts([{...original,part:''}],0,[]).added,0);
});

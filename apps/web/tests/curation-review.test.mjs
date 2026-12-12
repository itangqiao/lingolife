import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reviewDrafts,curationReviewShortcut} from '../src/features/curation/model/curation-batch.ts';
test('review queue excludes selected, existing and incomplete drafts',()=>{
 const d={part:'n.',meaning:'记录',example:'',selected:false};
 const rows=reviewDrafts([{wordId:'a',existing:[{part:'n.',meaning:'记录'}],drafts:[d,{...d,meaning:''},{...d,meaning:'档案',selected:true},{...d,meaning:'档案'},{...d,part:'v.',meaning:'录制'}]},{wordId:'b',existing:[],drafts:[d]}]);
 assert.deepEqual(rows.map(r=>[r.wordId,r.index]),[['a',4],['b',0]]);
});
test('shortcuts require unmodified, non-composing focus',()=>{
 const event={key:'1',repeat:false,modified:false,composing:false,blocked:false};
 assert.equal(curationReviewShortcut(event),'approve');assert.equal(curationReviewShortcut({...event,key:'2'}),'skip');
 for(const flag of ['repeat','modified','composing','blocked'])assert.equal(curationReviewShortcut({...event,[flag]:true}),null);
});

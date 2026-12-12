import test from 'node:test';
import assert from 'node:assert/strict';
import { draftFieldsValid, planBatchSelection, batchPreviewCounts } from '../src/features/curation/model/curation-batch.ts';
const draft=(part,meaning,selected=false,example='')=>({part,meaning,selected,example});
test('bulk selection preserves manual picks, skips missing and existing pairs, and deduplicates new pairs',()=>{
  const rows=[{wordId:'a',existing:[{part:'n.',meaning:'记录',archivedAt:'2026-01-01'}],drafts:[draft(' n. ','记录'),draft('v.','录制',true),draft('v.','录制'),draft('adj.',''),draft('n.','唱片'),draft(' n. ','唱片')]},{wordId:'b',existing:[],drafts:[draft('n.','书')] }];
  assert.deepEqual(planBatchSelection(rows,100),[{wordId:'a',index:4},{wordId:'b',index:0}]);
  assert.deepEqual(planBatchSelection(rows,2),[{wordId:'a',index:4}]);
  assert.deepEqual(planBatchSelection(rows,1),[]);
  assert.equal(rows[0].drafts[4].selected,false);
});
test('draft validation matches backend field lengths and permits missing examples',()=>{
  assert.equal(draftFieldsValid(draft('n.','书')),true);
  assert.equal(draftFieldsValid(draft(' ','书')),false);
  assert.equal(draftFieldsValid(draft('n.','x'.repeat(2001))),false);
  assert.equal(draftFieldsValid(draft('x'.repeat(101),'书')),false);
  assert.equal(draftFieldsValid(draft('n.','书',false,'x'.repeat(4001))),false);
});
test('preview counts distinct words and missing examples separately',()=>{
  assert.deepEqual(batchPreviewCounts([{wordId:'a',example:'I read.'},{wordId:'a',example:''},{wordId:'b',example:' '}]),{words:2,senses:3,missingExample:2});
});

import { denseDraftRows, filterDenseDraftRows } from '../src/features/curation/model/curation-batch.ts';
test('dense review keeps original indices and detects blocked, selected and incomplete drafts',()=>{
 const rows=denseDraftRows([{wordId:'a',existing:[{part:'n.',meaning:'记录'}],drafts:[draft('n.','记录'),draft('n.','唱片',true),draft('n.','唱片'),draft('',''),{...draft('n.','记录；档案'),splitParent:true},draft('n.','档案')]},{wordId:'b',existing:[],drafts:[draft('n.','唱片')]}]);
 assert.deepEqual(rows.map(r=>[r.wordId,r.index,r.status,r.reason]),[['a',0,'attention','重复义项'],['a',1,'selected',''],['a',2,'attention','重复义项'],['a',3,'attention','字段待完善'],['a',4,'attention','拆分原稿'],['a',5,'ready',''],['b',0,'ready','']]);
 assert.deepEqual(filterDenseDraftRows(rows,'ready').map(r=>[r.wordId,r.index]),[['a',5],['b',0]]);
 assert.equal(filterDenseDraftRows(rows,'selected').length,1);
 assert.equal(filterDenseDraftRows(rows,'attention').length,4);
 assert.equal(filterDenseDraftRows(rows,'all').length,7);
});
test('selected invalid or duplicate rows remain removable and appear in attention filter',()=>{
 const rows=denseDraftRows([{wordId:'a',existing:[],drafts:[draft('n.','书',true),draft('n.','书',true),draft('','',true)]}]);
 assert.equal(filterDenseDraftRows(rows,'selected').length,3);
 assert.equal(filterDenseDraftRows(rows,'attention').length,3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { draftFieldsValid, planBatchSelection, batchPreviewCounts } from '../src/curation-batch.ts';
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

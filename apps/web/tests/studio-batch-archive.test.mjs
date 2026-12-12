import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveBatchResult,batchAssetId,prepareHistoricalCardReview} from '../src/features/studio/production/model/studio-batch-archive.ts';
import {emptyStudioLibrary} from '../src/features/studio/catalog/model/studio-library.ts';
const task={id:'t1',title:'B1 · Work',prompt:'Create a reading',result:'original',mode:'reading',level:'B1',provider:'codex',completedAt:'2026-12-10T00:00:00Z'};
test('archive creates original session and asset together and preserves subsequent edits',()=>{
 const first=archiveBatchResult(emptyStudioLibrary(),task);
 assert.equal(first.sessions.length,1);assert.equal(first.assets[0].id,batchAssetId(task.id));
 const revised={...first,assets:[{...first.assets[0],content:'edited'}]};
 assert.equal(archiveBatchResult(revised,task),revised);
 assert.equal(revised.sessions[0].turns[1].content,'original');
 assert.throws(()=>archiveBatchResult({...first,assets:[],sessions:[{...first.sessions[0],turns:[{role:'user',content:'different'},{role:'assistant',content:'original'}]}]},task));
});

test('historical card review reuses saved edits, archives new results once and rejects mismatched assets',()=>{
 const card={...task,mode:'cards',prompt:'Generate cards',result:'plan\\tn.\\t计划\\tWe need a plan.'.replaceAll('\\t','\t')};
 const first=prepareHistoricalCardReview(emptyStudioLibrary(),card);
 assert.equal(first.content,card.result);assert.equal(first.revised,false);assert.equal(first.library.assets.length,1);
 const revised={...first.library,assets:[{...first.library.assets[0],content:'plan\tn.\t方案\tWe have a plan.'}]};
 const second=prepareHistoricalCardReview(revised,card);
 assert.equal(second.library,revised);assert.equal(second.content,revised.assets[0].content);assert.equal(second.revised,true);
 assert.equal(second.library.sessions[0].turns[1].content,card.result);
 assert.throws(()=>prepareHistoricalCardReview(revised,task));
 assert.throws(()=>prepareHistoricalCardReview({...revised,assets:[{...revised.assets[0],mode:'reading'}]},card),/身份冲突/);
});

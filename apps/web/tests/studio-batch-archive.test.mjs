import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveBatchResult,batchAssetId} from '../src/studio-batch-archive.ts';
import {emptyStudioLibrary} from '../src/studio-library.ts';
const task={id:'t1',title:'B1 · Work',prompt:'Create a reading',result:'original',mode:'reading',level:'B1',provider:'codex',completedAt:'2026-12-10T00:00:00Z'};
test('archive creates original session and asset together and preserves subsequent edits',()=>{
 const first=archiveBatchResult(emptyStudioLibrary(),task);
 assert.equal(first.sessions.length,1);assert.equal(first.assets[0].id,batchAssetId(task.id));
 const revised={...first,assets:[{...first.assets[0],content:'edited'}]};
 assert.equal(archiveBatchResult(revised,task),revised);
 assert.equal(revised.sessions[0].turns[1].content,'original');
 assert.throws(()=>archiveBatchResult({...first,assets:[],sessions:[{...first.sessions[0],turns:[{role:'user',content:'different'},{role:'assistant',content:'original'}]}]},task));
});

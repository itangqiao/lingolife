import test from 'node:test';
import assert from 'node:assert/strict';
import {createImportQueue,currentImportBatch,advanceImportQueue,decodeImportQueue} from '../src/curation-import-queue.ts';
test('split 5000-row import into 100-row batches and restore cursor',()=>{
 const q=createImportQueue('a','IELTS',Array.from({length:5000},(_,i)=>'word'+i+'\tn.\t义').join('\n'));
 assert.equal(currentImportBatch(q).length,100);
 const next=advanceImportQueue(q,Array.from({length:99},(_,i)=>i+1),[{line:100,reason:'重复'}]);
 assert.equal(next.cursor,100);assert.equal(next.staged,99);assert.deepEqual(next.issues,[{row:100,reason:'重复'}]);
 assert.equal(currentImportBatch(decodeImportQueue(JSON.stringify(next)))[0],'word100\tn.\t义');
 assert.equal(q.cursor,0);
});
test('advance only after every row is classified, including all-rejected batches',()=>{
 const q=createImportQueue('a','test','a\tn.\t甲\n\nb\tn.\t乙');
 assert.throws(()=>advanceImportQueue(q,[1],[]));
 assert.throws(()=>advanceImportQueue(q,[1],[{line:1,reason:'重复'}]));
 const done=advanceImportQueue(q,[],[{line:1,reason:'重复'},{line:2,reason:'缺失'}]);
 assert.equal(done.cursor,2);assert.equal(done.staged,0);assert.deepEqual(currentImportBatch(done),[]);
 assert.deepEqual(decodeImportQueue(JSON.stringify(done)),done);
});
test('reject corrupt checkpoints, invalid row counts and mismatched progress',()=>{
 const q=createImportQueue('a','test','a\tn.\t甲');
 for(const value of ['invalid', '{}', JSON.stringify({...q,cursor:1}),JSON.stringify({...q,rows:['a\nb']})])assert.throws(()=>decodeImportQueue(value));
 assert.throws(()=>createImportQueue('a','test',''));
 assert.throws(()=>createImportQueue('a','test',Array(5001).fill('a').join('\n')));
 assert.equal(decodeImportQueue(null),null);
});

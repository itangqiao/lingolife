import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeReadingFeedback,feedbackInstruction} from '../src/features/studio/reading/model/studio-reading-feedback-rules.ts';
const sample=(id,correct=4,over={})=>({assetId:id,documentId:id,createdAt:'2026-12-01T00:00:00.000Z',correct,total:4,wordCount:300,activeSeconds:120,lookupClicks:6,...over});
test('earliest revision per asset, old first attempts excluded, repeat success cannot inflate accuracy',()=>{
 const r=summarizeReadingFeedback([sample('a',1),sample('a',4,{documentId:'a2',createdAt:'2026-12-02T00:00:00.000Z'}),sample('b',2),sample('c',3),sample('old',4,{createdAt:'2026-01-01T00:00:00.000Z'}),sample('old')],'2026-09-01');
 assert.equal(r.documents,3);assert.equal(r.total,12);assert.equal(r.correct,6);assert.equal(r.mode,'consolidate');assert.equal(r.estimatedWpm,150);assert.equal(r.lookupClicksPer100Words,2);
});
test('timing uses only sufficiently timed documents and sample gating',()=>{
 const r=summarizeReadingFeedback([sample('a'),sample('b',4,{activeSeconds:null,lookupClicks:null}),sample('c',4,{activeSeconds:5,lookupClicks:1})],'2026-09-01');
 assert.equal(r.mode,'stretch');assert.equal(r.timedDocuments,1);assert.equal(r.accuracy,100);
 assert.equal(summarizeReadingFeedback([sample('a')],'2026-09-01').mode,'insufficient');
 assert.equal(summarizeReadingFeedback([],'2026-09-01').accuracy,null);
 assert.ok(feedbackInstruction('B1','stretch').includes('保持目标等级'));
});

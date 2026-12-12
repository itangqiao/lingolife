import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeProduction} from '../src/features/studio/production/model/studio-production-efficiency-rules.ts';
const plans=['a','b'].map(id=>({id,title:id,provider:'codex',createdAt:'2026-12-01'}));
const task=(id,planId,extra={})=>({id,planId,status:'succeeded',attempts:1,completedAt:'2026-12-02',validCandidate:true,coveredTerms:['Apply'],...extra});
const pub=(assetId,documentId,createdAt,correct)=>({assetId,documentId,createdAt,firstAttempt:{createdAt,correct,total:4}});
test('attempts, valid output, publication and first answers have separate denominators',()=>{
 const tasks=[task('t1','a',{attempts:2}),task('t2','a',{status:'failed',attempts:3,validCandidate:false}),task('t3','b',{validCandidate:false}),task('t4','b',{status:'pending',attempts:0})];
 const r=summarizeProduction(plans,tasks,[pub('batch-asset:t1','d1','2026-12-02',1),pub('batch-asset:t1','d2','2026-12-03',4),pub('other','d3','2026-12-01',4)]);
 assert.equal(r.summary.attempts,6);assert.equal(r.summary.succeeded,2);assert.equal(r.summary.validCandidates,1);assert.equal(r.summary.publishedAssets,1);assert.equal(r.summary.publicationVersions,2);assert.equal(r.summary.answeredAssets,1);assert.equal(r.summary.accuracy,25);assert.equal(r.summary.validPerAttempt,.17);assert.equal(r.summary.failed,1);assert.equal(r.summary.pending,1);
});
test('first covered terms are assigned by completion order, deduplicated across plans',()=>{
 const tasks=[task('later','a',{completedAt:'2026-12-04',coveredTerms:['apply','take part']}),task('early','b',{coveredTerms:[' Apply ','APPLY','handle']}),task('invalid','a',{validCandidate:false,coveredTerms:['unused']})];
 const r=summarizeProduction(plans,tasks,[]);assert.equal(r.summary.coveredTerms,3);assert.equal(r.summary.firstCoveredTerms,3);assert.equal(r.plans[0].firstCoveredTerms,1);assert.equal(r.plans[1].firstCoveredTerms,2);assert.equal(r.plans[0].coveredTerms,2);
});
test('empty data has null efficiency and no artificial accuracy',()=>{
 const r=summarizeProduction(plans,[],[]);assert.equal(r.summary.validPerAttempt,null);assert.equal(r.summary.accuracy,null);assert.equal(r.summary.firstTermsPerAttempt,null);
});

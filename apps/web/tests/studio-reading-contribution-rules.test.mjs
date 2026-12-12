import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeReadingContribution} from '../src/features/studio/reading/model/studio-reading-contribution-rules.ts';
const articles=['a','b'].map(documentId=>({documentId,assetId:documentId,title:documentId,level:'B1',attempts:1,targetCount:8}));
const event=(id,documentId,wordId,extra={})=>({id,documentId,wordId,text:wordId,kind:'reading_lookup',createdAt:'2026-12-10T01:00:00Z',baselineMastery:'NEW',baselineHasMeaning:false,currentMastery:'PASSIVE',currentHasMeaning:true,...extra});
test('distinct words are counted once globally and independently within articles',()=>{
 const r=summarizeReadingContribution(articles,[event('1','a','w'),event('2','b','w',{createdAt:'2026-12-10T02:00:00Z',baselineMastery:'PASSIVE',baselineHasMeaning:true}),event('3','a','w',{kind:'reading_understood'}),event('4','b','x',{currentMastery:'NEW'}),event('5','missing','y')]);
 assert.equal(r.summary.lookedUp,2);assert.equal(r.summary.baselineNew,2);assert.equal(r.summary.recognizedNow,1);assert.equal(r.summary.meaningFilledNow,2);assert.equal(r.summary.selfUnderstood,1);
 assert.equal(r.articles[1].lookedUp,2);assert.equal(r.articles[1].recognizedNow,0);
});
test('earliest observed baseline wins, unknown baseline and missing meaning are separate',()=>{
 const r=summarizeReadingContribution(articles,[event('later','a','w'),event('earlier','a','w',{createdAt:'2026-12-09T00:00:00Z',baselineMastery:null,baselineHasMeaning:null}),event('x','a','x',{currentHasMeaning:false}),event('y','b','y',{baselineMastery:'ACTIVE',baselineHasMeaning:true})]);
 assert.equal(r.summary.lookedUp,3);assert.equal(r.summary.baselineUnknown,1);assert.equal(r.summary.baselineNew,1);assert.equal(r.summary.recognizedNow,0);assert.equal(r.summary.meaningFilledNow,0);
 assert.equal(summarizeReadingContribution(articles,[]).summary.lookedUp,0);
});

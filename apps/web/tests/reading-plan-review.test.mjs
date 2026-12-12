import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewReadingPlan,reviewHistoryPage} from '../src/features/reading/model/reading-plan-review.ts';
const createdAt='2026-12-10T00:00:00.000Z',asOf='2026-12-10T01:00:00.000Z',at='2026-12-10T00:10:00.000Z';
const row=(kind,id,extra={})=>({kind,id,title:id,level:'B1',tokens:200,coverage:95,added:5,selfReportedAt:null,...extra});
const plan=(id,rows,evidence=[],minutes=10)=>({queue:{version:1,id,createdAt,budget:1000,minutes,rows},evidence,asOf});
const ev=(kind,id,extra={})=>({kind,id,source:kind,at,seconds:null,correct:null,total:null,...extra});
test('separate recorded completion, self reports, planned exposure and observed token counts',()=>{
 const r=reviewReadingPlan(plan('a',[row('lab','same'),row('document','same',{selfReportedAt:at}),row('story','other')],[ev('lab','same',{tokens:180,seconds:120,strategy:'full',correct:4,total:5,lookupForms:3,captureForms:1})]));
 assert.equal(r.recorded,1);assert.equal(r.self,1);assert.equal(r.pending,1);assert.equal(r.completion,66.7);assert.equal(r.recordedPlannedTokens,200);assert.equal(r.actualTokens,180);assert.equal(r.recordedAdded,5);assert.equal(r.fullWpm,90);assert.equal(r.accuracy,80);assert.equal(r.captureForms,1);
});
test('legacy archive has unknown actual tokens and speed; missing evidence is not zero',()=>{
 const r=reviewReadingPlan(plan('b',[row('lab','a'),row('story','b')],[ev('lab','a',{seconds:100,correct:0,total:4})]));
 assert.equal(r.actualTokens,null);assert.equal(r.fullWpm,null);assert.equal(r.accuracy,0);assert.equal(r.timed,1);assert.equal(r.labLexicalSamples,0);assert.equal(r.studioLookupSamples,0);
 const empty=reviewReadingPlan(plan('c',[row('lab','a')]));assert.equal(empty.accuracy,null);assert.equal(empty.observedSeconds,null);
});
test('studio and lab time remain distinct; only full lab sessions inform reading speed',()=>{
 const r=reviewReadingPlan(plan('d',[row('lab','a'),row('lab','b'),row('document','c')],[ev('lab','a',{seconds:300,tokens:300,strategy:'full',correct:3,total:4}),ev('lab','b',{seconds:200,tokens:400,strategy:'skim',correct:1,total:2}),ev('document','c',{source:'studio',seconds:180,tokens:200,lookupClicks:0,correct:2,total:4})]));
 assert.equal(r.labSeconds,500);assert.equal(r.studioSeconds,180);assert.equal(r.exceedsBudget,true);assert.equal(r.fullWpm,60);assert.equal(r.accuracy,60);assert.equal(r.studioLookupSamples,1);assert.equal(r.studioClicks,0);
});
test('ignore pre-plan or post-cutoff evidence; actual record takes precedence over self report',()=>{
 const r=reviewReadingPlan(plan('e',[row('document','a',{selfReportedAt:at}),row('lab','b'),row('lab','c')],[ev('document','a'),ev('lab','b',{at:createdAt}),ev('lab','c',{at:'2026-12-11T00:00:00.000Z'})]));
 assert.equal(r.recorded,1);assert.equal(r.self,0);assert.equal(r.pending,2);
});
test('page comparison uses pooled denominators, deduplicates plan IDs and excludes missing samples',()=>{
 const a=plan('a',[row('lab','a')],[ev('lab','a',{seconds:120,tokens:200,strategy:'full',correct:1,total:2})]);
 const b=plan('b',[row('lab','b'),row('lab','c')],[ev('lab','b',{seconds:60,tokens:200,strategy:'full',correct:6,total:8})]);
 const r=reviewHistoryPage([a,b,a]);assert.equal(r.plans,2);assert.equal(r.completion,66.7);assert.equal(r.accuracy,70);assert.equal(r.fullWpm,133.3);assert.equal(r.fullSamples,2);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyReview} from '../src/features/home/model/daily-review.ts';
const date='2026-12-10',now=Date.parse('2026-12-10T12:00:00+08:00');
const activity=[{date,words:12,promoted:7,later:5,known:8,actions:15}];
const snap=(date,headwordEstimate,method='v1')=>({date,headwordEstimate,knownForms:headwordEstimate+10,method,capturedAt:date+'T11:00:00+08:00'});
const budget={date,budget:50,processed:12,left:38,due:4,missing:3};
test('daily outcomes and today budget remain separate',()=>{
 const r=dailyReview(date,activity,[snap('2026-12-08',100),snap(date,95)],[],[],budget,now);
 assert.deepEqual(r.activity,activity[0]);assert.equal(r.budget.left,38);
 assert.deepEqual(r.change,{from:'2026-12-08',to:date,headwords:-5,forms:-5});
 assert.equal(r.readingAttempts,0);assert.equal(r.timing.samples,0);
});
test('missing observations and changed snapshot methods do not invent changes',()=>{
 const r=dailyReview('2026-12-09',activity,[snap('2026-12-08',100),snap(date,105)],null,null,budget,now);
 assert.equal(r.activity,null);assert.equal(r.snapshot,null);assert.equal(r.change,null);assert.equal(r.budget,null);assert.equal(r.readingAttempts,null);assert.equal(r.timing,null);
 assert.equal(dailyReview(date,activity,[snap('2026-12-09',100,'v2'),snap(date,105)],[],[],budget,now).change,null);
});
test('Beijing day boundary, deduplication and future sample exclusion',()=>{
 const sample=(id,createdAt,milliseconds=10000)=>({id,createdAt,milliseconds,promoted:true});
 const samples=[sample('a','2026-12-09T15:59:59Z'),sample('b','2026-12-09T16:00:00Z'),sample('b','2026-12-09T16:00:00Z'),sample('c','2026-12-10T03:00:00Z',50000),sample('d','2026-12-10T05:00:00Z'),sample('e','2026-12-10T01:00:00Z',0)];
 assert.deepEqual(dailyReview(date,activity,[],[],samples,budget,now).timing,{samples:2,minutes:1,promoted:2});
});
test('reading is grouped by actual level and selected date',()=>{
 const row=(date,level,attempts)=>({date,level,attempts,wpm:80,accuracy:75,lookupPer100:3});
 const r=dailyReview(date,activity,[],[{...row(date,'B2',2),wpm:null},row(date,'A2',1),row('2026-12-09','B1',3)],[],budget,now);
 assert.equal(r.readingAttempts,3);assert.deepEqual(r.reading.map(x=>x.level),['A2','B2']);assert.equal(r.reading[1].wpm,null);
});

test('server observations survive a slow browser clock without admitting future local timing',()=>{
 const capturedAt='2026-12-10T12:01:00+08:00';
 const snapshot={...snap(date,105),capturedAt};
 const result=dailyReview(date,activity,[snap('2026-12-09',100),snapshot],[],[{id:'future',createdAt:capturedAt,milliseconds:12000,promoted:true}],budget,now);
 assert.deepEqual(result.snapshot,snapshot);
 assert.equal(result.change.headwords,5);
 assert.equal(result.timing.samples,0);
});

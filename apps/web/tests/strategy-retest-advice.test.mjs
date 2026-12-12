import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyRetestAdvice} from '../src/features/learning/model/strategy-benefit.ts';
const timing={events:30,timed:27,coverage:90,activeMinutes:5,successesPerHour:100};
const baseline={start:'2026-01-01',end:'2026-01-07',activeDays:5,processed:100,promoted:50,reviewed:40,recallRate:75,timing:{breadth:timing,review:timing}};
const executionDays=date=>Array.from({length:5},(_,i)=>({date:new Date(Date.parse(date+'T00:00:00Z')+(i+1)*86400000).toISOString().slice(0,10),status:'done'}));
const entry=(id,date,promoted=65)=>({id,date,executionDays:executionDays(date),label:'先复习',frozenAt:'2026-06-01',snapshot:{version:1,baseline,followup:{...baseline,promoted}}});
const a=entry('a','2026-01-10'),b=entry('b','2026-02-10');
const advice=(items=[a,b],counts={a:0,b:0},total=items.length,earliest='2026-03-01')=>strategyRetestAdvice(a,items,counts,total,'2026-03-01',earliest);
test('complete repeated improvement permits preparation only after the separation date',()=>{
 assert.equal(advice().reason,'candidate');assert.equal(advice().ready,true);
 assert.equal(advice([a,b],{a:0,b:0},2,'2026-03-02').ready,false);
});
test('truncation, pending and excluded evidence prevent a recommendation',()=>{
 assert.equal(advice([a,b],{a:0,b:0},3).reason,'partial');
 assert.equal(advice([a,b,{...entry('c','2026-03-01'),frozenAt:null}],{a:0,b:0,c:0}).reason,'pending');
 assert.equal(advice([a,b],{a:0}).reason,'excluded');
 assert.equal(advice([a,b],{a:1,b:0}).reason,'excluded');
});
test('mixed outcomes remain observation only',()=>{
 assert.equal(advice([a,entry('b','2026-02-10',35)]).reason,'observe');
});

test('historical outcomes remain visible but low implementation evidence prevents a recommendation',()=>{
 const result=advice([a,{...b,executionDays:[]}]);
 assert.equal(result.report.status,'repeated');assert.equal(result.reason,'implementation');assert.equal(result.ready,false);
 assert.equal(result.implementationCount,1);
});
test('legacy low-feedback records do not hide an adverse result or block sufficient independent positive evidence',()=>{
 const c={...entry('c','2026-04-10'),executionDays:[]};
 assert.equal(advice([a,b,c],{a:0,b:0,c:0}).reason,'candidate');
 assert.equal(advice([a,b,{...entry('c','2026-04-10',35),executionDays:[]}],{a:0,b:0,c:0}).reason,'observe');
});

import {readFileSync} from 'node:fs';
test('same-label search retains its selected entry and uses consistent form date limits',()=>{
 const source=readFileSync(new URL('../src/features/learning/components/StrategyObservation.vue',import.meta.url),'utf8');
 assert.match(source,/pinned\.value=entry;filter\.value='all';keyword\.value=entry\.label;evidenceFilter\.value='all';void load\(entry\.id\)/);
 assert.match(source,/next\.today>evidenceDate\.value/);
 assert.match(source,/next\.date>formToday\.value/);
 assert.match(source,/:max="formToday"/);
 assert.equal([...source.matchAll(/role="tabpanel" tabindex="0"/g)].length,3);
 const reminder=readFileSync(new URL('../src/features/learning/components/StrategyDailyReminder.vue',import.meta.url),'utf8');
 assert.match(reminder,/if\(token===epoch\)\{data\.value=next;reportError\.value=''\}/);
});

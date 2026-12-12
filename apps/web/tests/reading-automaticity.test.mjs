import test from 'node:test';
import assert from 'node:assert/strict';
import {readingAutomaticity} from '../src/features/reading/model/reading-automaticity.ts';
const row=(i,extra={})=>({id:String(i),level:'B1',strategy:'full',startedAt:new Date(Date.UTC(2026,0,i)).toISOString(),correct:4,total:5,wpm:i<=3?100:120,exactCoverage:90,skills:[],...extra});
const sample=()=>Array.from({length:6},(_,i)=>row(i+1));
test('same level adjacent independent cohorts compare speed and question weighted understanding',()=>{
 const a=readingAutomaticity([...sample(),row(8,{strategy:'scan'}),row(9,{level:'B2'}),row(1)],'B1');
 assert.equal(a.available,6);assert.equal(a.before.samples,3);assert.equal(a.after.samples,3);assert.equal(a.speedChange,20);assert.equal(a.accuracyChange,0);assert.equal(a.status,'improved');
});
test('speed alone cannot compensate for low or declining understanding',()=>{
 const a=readingAutomaticity(sample().map(r=>Number(r.id)>3?{...r,correct:3}:r),'B1');
 assert.equal(a.status,'comprehension');assert.equal(a.speedChange,20);
 const b=readingAutomaticity(sample().map(r=>Number(r.id)<=3?{...r,correct:5}:r),'B1');
 assert.equal(b.status,'tradeoff');
});
test('missing timing and small question samples do not support comparison claims',()=>{
 assert.equal(readingAutomaticity(sample().slice(0,5),'B1').before,null);
 const a=readingAutomaticity(sample().map(r=>r.id==='6'?{...r,wpm:null}:r),'B1');
 assert.equal(a.status,'collect');assert.equal(a.speedChange,null);assert.equal(a.after.timed,2);
 assert.equal(readingAutomaticity(sample().map(r=>({...r,correct:2,total:2})),'B1').status,'collect');
});
test('latest ten valid records, equal group size, slower and unchanged speed',()=>{
 const a=readingAutomaticity(Array.from({length:13},(_,i)=>row(i+1,{wpm:i<8?150:120})),'B1');
 assert.equal(a.before.samples,5);assert.equal(a.after.samples,5);assert.equal(a.status,'slower');
 assert.equal(readingAutomaticity(sample().map(r=>({...r,wpm:100})),'B1').status,'steady');
});

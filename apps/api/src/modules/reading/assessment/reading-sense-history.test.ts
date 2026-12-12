import test from 'node:test';
import assert from 'node:assert/strict';
import {readingHistoryLimit,summarizeReadingSenseHistory} from './reading-sense-history';
const now=new Date('2026-12-11T04:00:00Z');
const row=(id:string,date:string,body='a',result='recognized',fingerprint='v1')=>({id,senseId:'sense',senseFingerprint:fingerprint,bodyHash:body.repeat(64),result,createdAt:new Date(date)});
test('latest per version and body, UTC+8 days, overlapping windows and future exclusion',()=>{
 const r=summarizeReadingSenseHistory([
 row('1','2026-12-10T15:59:00Z'),row('2','2026-12-10T16:00:00Z','a','reinforce'),row('3','2026-12-11T01:00:00Z','b'),
 row('4','2026-11-20T01:00:00Z','c'),row('5','2026-12-11T05:00:00Z','d'),row('6','2026-12-11T02:00:00Z','a','recognized','v2')
 ],now);
 assert.deepEqual(r.points.map(p=>p.date),['2026-11-20','2026-12-10','2026-12-11']);
 assert.deepEqual(r.periods[0],{days:7,records:4,versions:2,pairs:3,recognized:2,reinforce:1,multiRecognized:0});
 assert.equal(r.periods[1].multiRecognized,1);assert.equal(r.scanned,5);
});
test('empty, invalid and capped samples remain explicit',()=>{
 const r=summarizeReadingSenseHistory([],now);assert.equal(r.points.length,0);assert.equal(r.periods[0].pairs,0);
 const rows=Array.from({length:readingHistoryLimit+1},(_,i)=>row(String(i),'2026-12-11T01:00:00Z'));
 const capped=summarizeReadingSenseHistory(rows,now);assert.equal(capped.limited,true);assert.equal(capped.scanned,readingHistoryLimit);assert.equal(capped.periods[0].pairs,1);
 assert.equal(summarizeReadingSenseHistory([row('bad','2026-12-11T01:00:00Z','z')],now).points.length,0);
});

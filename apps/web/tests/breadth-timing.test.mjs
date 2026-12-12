import test from 'node:test';
import assert from 'node:assert/strict';
import {newClock,tickClock,takeClock,timingSample,summarizeTiming} from '../src/shared/learning/timing/breadth-timing.ts';
test('foreground time excludes idle, hidden and long scheduler gaps',()=>{
 let c=tickClock(newClock(0),0,true);
 for(let n=1000;n<=70000;n+=1000)c=tickClock(c,n,true);
 assert.equal(c.elapsed,60000);
 c=tickClock(c,70000,false);
 c=tickClock(c,90000,true);
 c=tickClock(c,91000,true);
 c=tickClock(c,120000,true);
 assert.equal(c.elapsed,61000);
 c=tickClock(c,121000,true,true);
 assert.equal(takeClock(c).milliseconds,62000);
 assert.equal(takeClock(c).clock.elapsed,0);
});
test('visibility changes and interaction restart the idle allowance',()=>{
 let c=tickClock(newClock(0),0,true);
 c=tickClock(c,1000,false);
 c=tickClock(c,2000,false);
 c=tickClock(c,3000,true);
 c=tickClock(c,4000,true,true);
 assert.equal(c.elapsed,2000);
});
const base={id:'12345678-1234-1234-1234-123456789abc',wordId:'w',createdAt:'2026-12-10T00:00:00Z',milliseconds:15000,promoted:true};
test('validate persisted samples and reject malformed or tiny intervals',()=>{
 assert.deepEqual(timingSample(base),base);
 assert.equal(timingSample({...base,milliseconds:0}),null);
 assert.equal(timingSample({...base,createdAt:'invalid'}),null);
 assert.equal(timingSample({...base,promoted:'yes'}),null);
});
test('timed yield uses only matching samples, deduplicates IDs and requires enough evidence',()=>{
 const now=Date.parse('2026-12-10T01:00:00Z');
 const rows=Array.from({length:5},(_,i)=>({...base,id:String(i),wordId:'w'+i,promoted:i<3}));
 const r=summarizeTiming([...rows,rows[0],{...base,id:'old',createdAt:'2026-11-01T00:00:00Z'}],now,7);
 assert.equal(r.samples,5);assert.equal(r.minutes,1.3);assert.equal(r.promoted,3);assert.equal(r.uniquePromoted,3);assert.equal(r.perHour,144);
 assert.equal(summarizeTiming(rows.slice(0,4),now,7).perHour,null);
});

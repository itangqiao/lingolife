import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyInventory,strategyEvidence,selectStrategyEvidence,recommendBatch} from '../src/features/breadth/model/breadth-strategy.ts';
const now=Date.parse('2026-12-10T04:00:00Z');
const status={asOf:new Date(now).toISOString(),recommended:{left:35,handledIds:['done']},states:[{wordId:'due',dueAt:'2026-12-09T00:00:00Z'},{wordId:'later',dueAt:'2026-12-11T00:00:00Z'}]};
const word=(id,meaning='x',mastery='NEW')=>({id,meaning,mastery});
test('inventory uses global distinct eligible words, excluding handled, cooling and missing',()=>{
 assert.deepEqual(strategyInventory([word('due'),word('due'),word('later'),word('done'),word('fresh'),word('blank',' '),word('known','x','PASSIVE')],status),{due:1,fresh:1,cooling:1,missing:1,handled:1});
});
const samples=Array.from({length:10},(_,i)=>({id:String(i),createdAt:'2026-12-10T03:00:00Z',milliseconds:15000,promoted:i<6}));
test('matched recent samples require both minimum duration and count',()=>{
 const e=strategyEvidence([...samples,samples[0],{...samples[0],id:'old',createdAt:'2026-11-01T00:00:00Z'}],now);
 assert.equal(e.samples,10);assert.equal(e.secondsPerAction,15);assert.equal(e.recognition,60);
 assert.equal(strategyEvidence(samples.slice(0,9),now).secondsPerAction,null);
 assert.equal(strategyEvidence(samples.map(x=>({...x,milliseconds:1000})),now).secondsPerAction,null);
});
const inventory={due:12,fresh:100,cooling:2,missing:3,handled:4};
test('time budget includes buffer and never exceeds daily budget or inventory',()=>{
 const e=strategyEvidence(samples,now);
 const p=recommendBatch(10,35,inventory,e);
 assert.equal(p.target,32);assert.equal(p.due,12);assert.equal(p.fresh,20);assert.equal(p.estimatedMinutes,8);
 assert.equal(recommendBatch(30,5,inventory,e).target,5);
 assert.equal(recommendBatch(30,500,{...inventory,due:1,fresh:2},e).target,3);
 assert.equal(recommendBatch(30,0,inventory,e).reason,'budget');
});
test('insufficient samples use small trial without estimated duration',()=>{
 const e=strategyEvidence([],now);
 const p=recommendBatch(5,100,inventory,e);
 assert.equal(p.target,10);assert.equal(p.due,10);assert.equal(p.remainingDue,2);assert.equal(p.estimatedMinutes,null);assert.equal(p.reason,'pilot');
 assert.equal(recommendBatch(10,10,{...inventory,due:0,fresh:0},e).reason,'inventory');
});

test('server pace takes priority without mixing local event counts; fallback preserves pilot',()=>{
 const local=strategyEvidence(samples,now),server={...local,samples:20,minutes:10,secondsPerAction:30};
 assert.deepEqual(selectStrategyEvidence(server,local),{...server,source:'server'});
 assert.equal(recommendBatch(10,100,inventory,selectStrategyEvidence(server,local)).target,16);
 const pilot=strategyEvidence([],now);
 assert.deepEqual(selectStrategyEvidence(pilot,local),{...local,source:'local'});
 assert.deepEqual(selectStrategyEvidence(undefined,pilot),{...pilot,source:'pilot'});
});

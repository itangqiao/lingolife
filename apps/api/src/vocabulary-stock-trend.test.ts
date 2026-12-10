import test from 'node:test';
import assert from 'node:assert/strict';
import {vocabularyStockTrend} from './vocabulary-stock-trend';
const today='2026-12-10',now=new Date(today+'T12:00:00Z');
const point=(date:string,count:number)=>({date,capturedAt:new Date(date+'T00:00:00Z'),headwordEstimate:count});
const rows=[point('2026-11-20',2000),point('2026-11-25',2200),point('2026-11-30',2100),point('2026-12-05',2300),point('2026-12-10',2400)];
test('observed net stock change uses elapsed calendar days, including decreases and gaps',()=>{
 const r=vocabularyStockTrend(rows,today,2400,8000,[],now);
 assert.equal(r.periods[0].delta,400);assert.equal(r.periods[0].span,20);assert.equal(r.periods[0].rate,20);
 assert.equal(r.forecast.days,380);
});
test('sparse, stale, imported and declining samples suppress projections',()=>{
 assert.equal(vocabularyStockTrend(rows.slice(0,2),today,2400,8000,[],now).forecast.reason,'samples');
 assert.equal(vocabularyStockTrend(rows.slice(0,-1),today,2400,8000,[],now).forecast.reason,'samples');
 assert.equal(vocabularyStockTrend(rows,today,2400,8000,[new Date('2026-12-01')],now).forecast.reason,'import');
 const declining=[...rows.slice(0,-1),point(today,1900)];
 assert.equal(vocabularyStockTrend(declining,today,1900,9000,[],now).forecast.reason,'nonpositive');
});
test('capacity and reached milestone override the projection; missing stock change remains null',()=>{
 assert.equal(vocabularyStockTrend(rows,today,2400,100,[],now).forecast.reason,'inventory');
 assert.equal(vocabularyStockTrend([],today,10000,0,[],now).forecast.days,0);
 assert.equal(vocabularyStockTrend([],today,2000,9000,[],now).periods[0].delta,null);
});

test('deadline scenarios use remaining stock, never invent an observed pace, and keep inventory constraints',()=>{
 const r=vocabularyStockTrend(rows,today,2400,100,[],now);
 assert.equal(r.forecast.reason,'inventory');assert.equal(r.forecast.shortfall,7500);
 assert.equal(r.planning.observedPerDay,20);
 assert.deepEqual(r.planning.scenarios,[{targetDays:180,requiredPerDay:42.3,additionalPerDay:22.3},{targetDays:365,requiredPerDay:20.9,additionalPerDay:0.9},{targetDays:730,requiredPerDay:10.5,additionalPerDay:0}]);
 const insufficient=vocabularyStockTrend([],today,2400,8000,[],now);
 assert.equal(insufficient.planning.observedPerDay,null);assert.equal(insufficient.planning.scenarios[1].requiredPerDay,20.9);assert.equal(insufficient.planning.scenarios[1].additionalPerDay,null);
 const reached=vocabularyStockTrend(rows,today,10000,0,[],now);assert.equal(reached.planning.scenarios[0].requiredPerDay,0);assert.equal(reached.planning.scenarios[0].additionalPerDay,null);
 const imported=vocabularyStockTrend(rows,today,2400,8000,[new Date('2026-12-01')],now);assert.equal(imported.planning.observedPerDay,null);
 const declining=vocabularyStockTrend([...rows.slice(0,-1),point(today,1900)],today,1900,9000,[],now);assert.equal(declining.planning.observedPerDay,-5);assert.equal(declining.planning.scenarios[1].additionalPerDay,27.2);
});

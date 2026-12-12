import test from 'node:test';
import assert from 'node:assert/strict';
import {senseCoverageHistory} from '../src/features/vocabulary/model/sense-coverage-history.ts';
const point=(date,recorded,senseTotal,senseKnown,wordsWithSenses)=>({date,recorded,senseTotal,senseKnown,wordsWithSenses});
test('legacy and invalid counts remain unavailable',()=>{
 const r=senseCoverageHistory([{date:'2026-12-01',recorded:20},point('2026-12-02',20,4,5,2),point('2026-12-03',20,8,4,6)]);
 assert.equal(r.unavailable,2);assert.equal(r.latest.coverage,30);assert.equal(r.periods[0].delta,null);
});
test('real dates and changing denominators preserve negative deltas',()=>{
 const r=senseCoverageHistory([point('2026-12-11',20,9,3,6),point('2026-12-01',10,10,5,8),point('2026-12-08',10,12,6,8)]);
 assert.equal(r.periods[0].observations,2);assert.deepEqual(r.periods[0].delta,{total:-3,known:-3,covered:-2,coverage:-50});
 assert.equal(r.periods[1].observations,3);assert.equal(r.periods[1].from,'2026-12-01');
});
test('empty denominator is unknown while observed zero is real',()=>{
 const r=senseCoverageHistory([point('2026-12-10',0,0,0,0),point('2026-12-11',2,0,0,0)]);
 assert.equal(r.points[0].coverage,null);assert.equal(r.latest.coverage,0);assert.equal(r.periods[0].delta.coverage,null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {latestStrategyDay,strategyWindowComplete} from '../src/features/learning/model/strategy-calendar.ts';
test('a fresh archive date advances a stale trend clock, never reverses it',()=>{
 assert.equal(latestStrategyDay('2026-12-17T15:59:59.999Z','2026-12-18'),'2026-12-18');
 assert.equal(latestStrategyDay('2026-12-17T16:00:00Z','2026-12-17'),'2026-12-18');
 assert.equal(latestStrategyDay('2026-12-17T16:00:00Z','2026-02-30'),'2026-12-18');
 assert.equal(latestStrategyDay('2026-12-17T16:00:00Z'),'2026-12-18');
});
test('archive becomes eligible on the eighth Beijing day after the adjustment',()=>{
 assert.equal(strategyWindowComplete('2026-12-10','2026-12-17'),false);
 assert.equal(strategyWindowComplete('2026-12-10','2026-12-18'),true);
 assert.equal(strategyWindowComplete('2026-12-28','2027-01-05'),true);
 assert.equal(strategyWindowComplete('2026-02-30','2026-03-10'),false);
});

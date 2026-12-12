import test from 'node:test';
import assert from 'node:assert/strict';
import {strategyDailyWindow,observedStrategyDays} from './strategy-observation-rules';
test('daily experiment window advances at Beijing midnight',()=>{
 assert.deepEqual(strategyDailyWindow(new Date('2026-12-17T15:59:59.999Z')),{today:'2026-12-17',first:'2026-12-10'});
 assert.deepEqual(strategyDailyWindow(new Date('2026-12-17T16:00:00Z')),{today:'2026-12-18',first:'2026-12-11'});
 assert.equal(observedStrategyDays('2026-12-10','2026-12-10'),0);
 assert.equal(observedStrategyDays('2026-12-10','2026-12-11'),0);
 assert.equal(observedStrategyDays('2026-12-10','2026-12-17'),6);
 assert.equal(observedStrategyDays('2026-12-10','2026-12-18'),7);
 assert.equal(observedStrategyDays('2026-12-10','2027-01-01'),7);
});

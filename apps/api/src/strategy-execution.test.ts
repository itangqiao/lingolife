import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStrategyExecution} from './strategy-observation-rules';
test('only current Beijing follow-up days accept explicit self-report statuses',()=>{
 const at=new Date('2026-12-10T16:00:00Z');
 for(const status of ['done','partial','skipped'])assert.deepEqual(parseStrategyExecution({date:'2026-12-11',status},'2026-12-10',at),{date:'2026-12-11',status});
 assert.equal(parseStrategyExecution({date:'2026-12-11',status:'done'},'2026-12-11',at),null);
 assert.equal(parseStrategyExecution({date:'2026-12-10',status:'done'},'2026-12-09',at),null);
 assert.equal(parseStrategyExecution({date:'2026-12-11',status:'unknown'},'2026-12-10',at),null);
 assert.ok(parseStrategyExecution({date:'2026-12-17',status:'done'},'2026-12-10',new Date('2026-12-17T15:59:59.999Z')));
 assert.equal(parseStrategyExecution({date:'2026-12-18',status:'done'},'2026-12-10',new Date('2026-12-17T16:00:00Z')),null);
});

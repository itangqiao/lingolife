import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStrategyObservation} from './strategy-observation-rules';
test('validates canonical Beijing dates and trims labels without accepting future or expired windows',()=>{
 const now=new Date('2026-12-10T16:00:00Z');
 assert.deepEqual(parseStrategyObservation({date:'2026-12-11',label:' 先复习10词 '},now),{date:'2026-12-11',label:'先复习10词'});
 assert.equal(parseStrategyObservation({date:'2026-12-12',label:'test'},now),null);
 assert.equal(parseStrategyObservation({date:'2026-02-30',label:'test'},now),null);
 assert.ok(parseStrategyObservation({date:'2025-12-18',label:'test'},now));
 assert.equal(parseStrategyObservation({date:'2025-12-17',label:'test'},now),null);
 assert.equal(parseStrategyObservation({date:'2026-12-11',label:' '.repeat(80)},now),null);
 assert.equal(parseStrategyObservation({date:'2026-12-11',label:'x'.repeat(81)},now),null);
 assert.equal(parseStrategyObservation({date:'2026-12-11',label:'a\nb'},now),null);
});

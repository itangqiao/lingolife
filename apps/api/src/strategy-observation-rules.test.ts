import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStrategyObservation,parseStrategyFilter,strategyOverlapCounts} from './strategy-observation-rules';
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

test('archive filters reject invalid inputs and preserve literal trimmed search',()=>{
 assert.deepEqual(parseStrategyFilter('frozen','  test_  ','c123'),{status:'frozen',q:'test_',cursor:'c123'});
 assert.deepEqual(parseStrategyFilter(),{status:'all',q:'',cursor:null});
 assert.equal(parseStrategyFilter('other'),null);assert.equal(parseStrategyFilter('all','x'.repeat(81)),null);assert.equal(parseStrategyFilter('pending','x','bad cursor'),null);
});
test('overlap counts use complete date groups including other same-day records and boundary days',()=>{
 const records=[{id:'a',date:'2026-12-10'},{id:'b',date:'2026-12-11'}];
 const dates=[{date:'2026-11-25',count:10},{date:'2026-11-26',count:2},{date:'2026-12-10',count:3},{date:'2026-12-11',count:1},{date:'2026-12-25',count:4}];
 assert.deepEqual(strategyOverlapCounts(records,dates),{a:5,b:7});
});

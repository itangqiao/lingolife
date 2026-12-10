import test from 'node:test';
import assert from 'node:assert/strict';
import {retentionRates} from './breadth-retention-rates';
test('retention success and observation coverage have different denominators',()=>{
 assert.deepEqual(retentionRates({days:7,cohort:100,eligible:80,tested:20,correct:15,awaiting:30,unobserved:30}),
 {days:7,cohort:100,eligible:80,tested:20,correct:15,awaiting:30,unobserved:30,notDue:20,missed:5,rate:75,coverage:25});
});
test('no tests means unknown recall; eligible but unobserved means zero coverage',()=>{
 const due=retentionRates({days:14,cohort:3,eligible:2,tested:0,correct:0,awaiting:1,unobserved:1});
 assert.equal(due.rate,null);assert.equal(due.coverage,0);
 const fresh=retentionRates({days:30,cohort:3,eligible:0,tested:0,correct:0,awaiting:0,unobserved:0});
 assert.equal(fresh.rate,null);assert.equal(fresh.coverage,null);
});

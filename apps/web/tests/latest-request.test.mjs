import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLatestRequestGate } from '../src/shared/lib/latest-request.ts';
test('latest refresh supersedes stale responses',()=>{
  const gate=createLatestRequestGate(),first=gate.begin(),second=gate.begin();
  assert.equal(gate.isCurrent(second),true);
  assert.equal(gate.isCurrent(first),false);
  const third=gate.begin();
  assert.equal(gate.isCurrent(second),false);
  assert.equal(gate.isCurrent(third),true);
});
test('independent providers have independent request generations',()=>{
  const a=createLatestRequestGate(),b=createLatestRequestGate();
  const first=a.begin(),other=b.begin();a.begin();
  assert.equal(a.isCurrent(first),false);
  assert.equal(b.isCurrent(other),true);
});

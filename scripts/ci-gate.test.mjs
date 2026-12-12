import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const gate=fileURLToPath(new URL('./ci-gate.sh',import.meta.url));
const full={MERGE_CHECK:'skipped',PLAN:'success',API_REQUIRED:'true',WEB_REQUIRED:'true',API_TESTS:'success',DATABASE_BUILD:'success',WEB_BUILD:'success',REUSED:''};
const docs={...full,API_REQUIRED:'false',WEB_REQUIRED:'false',API_TESTS:'skipped',DATABASE_BUILD:'skipped',WEB_BUILD:'skipped'};
const web={...docs,WEB_REQUIRED:'true',WEB_BUILD:'success'};
const reused={...docs,MERGE_CHECK:'success',PLAN:'skipped',REUSED:'true'};
function run(env){const r=spawnSync('bash',[gate],{env:{...process.env,...env},encoding:'utf8'});assert.ifError(r.error);assert.equal(r.signal,null);return r;}
test('all permitted scope plans and exact-reuse result succeed',()=>{
  for(const p of [full,docs,web,reused])assert.equal(run(p).status,0);
});
test('mandatory API and database lanes each fail closed, including first failure in pair',()=>{
  for(const lane of ['API_TESTS','DATABASE_BUILD','WEB_BUILD','PLAN']){
    for(const status of ['failure','cancelled','skipped',''])assert.notEqual(run({...full,[lane]:status}).status,0,lane+' '+status);
  }
});
test('unexpected skipped-lane results and missing or unknown planner flags fail closed',()=>{
  for(const lane of ['API_TESTS','DATABASE_BUILD','WEB_BUILD'])for(const status of ['failure','success','cancelled',''])assert.notEqual(run({...docs,[lane]:status}).status,0,lane+' '+status);
  for(const flag of ['API_REQUIRED','WEB_REQUIRED'])for(const value of ['','unknown'])assert.notEqual(run({...full,[flag]:value}).status,0);
  assert.notEqual(run({...full,REUSED:'unknown'}).status,0);
});
test('reuse requires successful lookup and every other lane skipped',()=>{
  for(const lane of ['PLAN','API_TESTS','DATABASE_BUILD','WEB_BUILD'])assert.notEqual(run({...reused,[lane]:'success'}).status,0);
  for(const status of ['failure','cancelled','skipped',''])assert.notEqual(run({...reused,MERGE_CHECK:status}).status,0);
});

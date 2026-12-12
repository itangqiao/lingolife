import test from 'node:test';
import assert from 'node:assert/strict';
import {validateScanMillis,scanResult} from './reading-scan-timing';
const q=[{id:'1',focus:'detail',ok:true},{id:'2',focus:'inference',ok:true},{id:'3',focus:'evidence',ok:false}];
test('times match locating questions in original order and preserve incorrect timing',()=>{
 assert.deepEqual(validateScanMillis([12000,18000],q,true,'scan',30),[12000,18000]);
 const s=scanResult(q,[12000,18000],30,true,'scan')!;
 assert.deepEqual([s.total,s.correct,s.millis,s.meanSeconds,s.correctMeanSeconds],[2,1,30000,15,12]);
 assert.deepEqual(s.items.map(i=>i.id),['1','3']);
});
test('legacy records remain untimed, invalid arrays or modes fail',()=>{
 assert.deepEqual(validateScanMillis(undefined,q,true,'scan',30),[]);
 assert.equal(scanResult(q,[],30,true,'scan'),null);
 for(const bad of [[],[1],[1,2,3],[0,2],[1.2,3],[15000,17000],['1',2],null])assert.throws(()=>validateScanMillis(bad,q,true,'scan',30));
 assert.throws(()=>validateScanMillis([1,2],q,false,'scan',30));
 assert.throws(()=>validateScanMillis([1,2],q,true,'full',30));
 assert.equal(scanResult(q,[15000,17000],30,true,'scan'),null);
});
test('all wrong has no correct-only duration',()=>{
 const s=scanResult(q.map(x=>({...x,ok:false})),[12000,18000],30,true,'scan')!;
 assert.equal(s.correct,0);assert.equal(s.correctMeanSeconds,null);
});

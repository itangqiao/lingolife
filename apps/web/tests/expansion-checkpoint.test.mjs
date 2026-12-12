import test from 'node:test';
import assert from 'node:assert/strict';
import {restoreExpansion,parseExpansionCheckpoint,restoreExpansionCheckpoint} from '../src/features/breadth/model/expansion-checkpoint.ts';
test('restore only original still valid content in original order',()=>{
 const a={id:'a',kind:'sense',senseFingerprint:'one'},b={id:'b',kind:'collocation',senseFingerprint:'one',fingerprint:'two',version:1},c={id:'c',kind:'phrase'};
 assert.deepEqual(restoreExpansion([a,b,c],[c,{...b,version:2},a,{id:'d',kind:'sense'}]),[a,c]);
});

const requestId='23f066ac-588c-47c6-b7f2-9cb5f75bdced';
const saved={version:1,kind:'collocation',category:'all',multiOnly:true,snapshotId:'',band:1,size:30,total:10,confirmed:1,promoted:1,skipped:0,deferred:0,rows:[{id:'a',kind:'collocation',senseFingerprint:'s',fingerprint:'c',version:0},{id:'b',kind:'collocation',senseFingerprint:'s',fingerprint:'d',version:1}],requests:[['a',{id:requestId,action:'later'}]]};
test('checkpoint accepts valid existing v1 data and rejects malformed or inconsistent content',()=>{
 assert.deepEqual(parseExpansionCheckpoint(JSON.stringify(saved)),saved);
 for(const invalid of [{...saved,band:0},{...saved,rows:[saved.rows[0],saved.rows[0]]},{...saved,rows:[{...saved.rows[0],version:-1}]},{...saved,rows:[{...saved.rows[0],fingerprint:undefined}]},{...saved,requests:[['missing',{id:requestId,action:'later'}]]},{...saved,requests:[['a',{id:'invalid',action:'known'}]]},{...saved,requests:[['a',{id:requestId,action:'known'}],['b',{id:requestId,action:'later'}]]},{...saved,promoted:2},{...saved,total:1}]){
  assert.equal(parseExpansionCheckpoint(JSON.stringify(invalid)),null);
 }
 assert.equal(parseExpansionCheckpoint('{'),null);
});
test('recovery drops stale content and pending requests without counting a confirmation',()=>{
 const parsed=parseExpansionCheckpoint(JSON.stringify(saved));
 assert.ok(parsed);
 const result=restoreExpansionCheckpoint(parsed,[{...saved.rows[0],version:2},saved.rows[1]]);
 assert.deepEqual(result,{rows:[saved.rows[1]],requests:[],removed:1});
 assert.deepEqual(restoreExpansionCheckpoint(parsed,[]),{rows:[],requests:[],removed:2});
 assert.deepEqual(restoreExpansionCheckpoint(parsed,saved.rows).requests,saved.requests);
});

test('known-headword filter is optional for old checkpoints and restricted to sense batches',()=>{
 const sense={...saved,kind:'sense',knownOnly:true,rows:[{id:'a',kind:'sense',senseFingerprint:'s'}],requests:[]};
 assert.deepEqual(parseExpansionCheckpoint(JSON.stringify(sense)),sense);
 assert.equal(parseExpansionCheckpoint(JSON.stringify({...saved,knownOnly:true})),null);
 assert.equal(parseExpansionCheckpoint(JSON.stringify({...sense,knownOnly:'true'})),null);
 assert.deepEqual(parseExpansionCheckpoint(JSON.stringify({...saved,knownOnly:false})),{...saved,knownOnly:false});
});

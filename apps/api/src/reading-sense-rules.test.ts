import test from 'node:test';
import assert from 'node:assert/strict';
import {readingSenseLocation,readingSenseContext,parseSenseRecognition,sameSenseRecognition} from './reading-sense-rules';
test('only a literal single target and positive paragraph are accepted',()=>{
 assert.deepEqual(readingSenseLocation(' Address ','2'),{term:'address',paragraph:2});
 for(const [term,paragraph] of [['look up',1],['a,b',1],['address',0],['address',1.5],['address',null],['[bad]',1],['address',true]])assert.equal(readingSenseLocation(term,paragraph),null);
});
test('exact paragraph occurrence excludes substring and other paragraphs',()=>{
 const paragraphs=['The address is correct.','They addressed the audience.','Please address this issue.'];
 assert.equal(readingSenseContext(paragraphs,'address',1),paragraphs[0]);
 assert.equal(readingSenseContext(paragraphs,'address',2),null);
 assert.equal(readingSenseContext(paragraphs,'address',3),paragraphs[2]);
 assert.equal(readingSenseContext(paragraphs,'address',4),null);
});
test('record validates explicit choice, strips untrusted snapshots and detects conflicting replay',()=>{
 const input={term:'address',paragraph:1,senseId:'sense1',senseFingerprint:'fingerprint',result:'recognized'};
 assert.deepEqual(parseSenseRecognition({...input,meaning:'untrusted',context:'untrusted'}),input);
 for(const invalid of [null,{...input,paragraph:'1'},{...input,senseId:''},{...input,senseFingerprint:''},{...input,result:'correct'}])assert.equal(parseSenseRecognition(invalid),null);
 const parsed=parseSenseRecognition(input)!;
 assert.equal(sameSenseRecognition(input,parsed),true);
 assert.equal(sameSenseRecognition({...input,result:'reinforce'},parsed),false);
 assert.equal(sameSenseRecognition({...input,senseFingerprint:'changed'},parsed),false);
});

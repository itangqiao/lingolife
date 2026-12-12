import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRelationQuery,matchingForm,duplicateExampleGroups} from './studio-relations';
test('relation lookup normalizes complete terms and matches full token boundaries',()=>{
 assert.equal(parseRelationQuery('  MAKE  a decision '),'make a decision');
 assert.throws(()=>parseRelationQuery('  '));assert.throws(()=>parseRelationQuery('x'.repeat(201)));
 assert.equal(matchingForm('She made a decision.',['decision','make a decision']),'decision');
 assert.equal(matchingForm('indecision',['decision']),null);
});
test('duplicate clues exclude historical contexts and require distinct senses',()=>{
 const sample={id:'1',text:'Make a decision.',senseId:'s1',senseFingerprint:'current',sense:{fingerprint:'current'}};
 assert.deepEqual(duplicateExampleGroups([sample,{...sample,id:'2'}]),[]);
 assert.deepEqual(duplicateExampleGroups([sample,{...sample,id:'2',senseId:'s2',senseFingerprint:'old'}]),[]);
 assert.equal(duplicateExampleGroups([sample,{...sample,id:'3',senseId:'s2',text:'make a decision.'}])[0].examples.length,2);
});

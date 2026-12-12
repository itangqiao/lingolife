import test from 'node:test';
import assert from 'node:assert/strict';
import { maskCollocation,correctCollocation,makeCollocationQuestion } from './collocation-quiz';
test('mask only one complete literal phrase without removing unrelated words',()=>{
 assert.equal(maskCollocation('We MAKE  A decision today.','make a decision'),'We _____ today.');
 assert.equal(maskCollocation('We remake a decision.','make a decision'),null);
 assert.equal(maskCollocation('Make a decision, then make a decision.','make a decision'),null);
 assert.equal(maskCollocation('make a decision','make a decision'),null);
 assert.equal(maskCollocation('Use C++ today.','C++'),'Use _____ today.');
 assert.equal(correctCollocation('make a decision',' MAKE  A DECISION '),true);
 assert.equal(correctCollocation('make a decision','reach a decision'),false);
});
test('prefer current linked example, fall back to primary, reject stale meaning',()=>{
 const row={id:'c',phrase:'make a decision',meaning:'做决定',version:0,fingerprint:'c1',senseFingerprint:'s1',sourceExampleId:'e',sense:{fingerprint:'s1',example:'We make a decision today.',part:'n.',examples:[{id:'e',text:'Please make a decision soon.',senseFingerprint:'s1'}]}};
 assert.equal(makeCollocationQuestion(row)?.exampleId,'e');
 assert.equal(makeCollocationQuestion({...row,sense:{...row.sense,examples:[]}})?.exampleId,null);
 assert.equal(makeCollocationQuestion({...row,senseFingerprint:'old'}),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCollocationQuestion } from './collocation-quiz';
const row={id:'c',phrase:'make a decision',meaning:'做决定',version:0,fingerprint:'c1',senseFingerprint:'s1',sourceExampleId:'e',sense:{fingerprint:'s1',example:'We make a decision today.',part:'n.',examples:[{id:'e',text:'Please make a decision soon.',senseFingerprint:'s1'}]}};
test('recall prompt only includes Chinese meaning; optional example remains feedback',()=>{
 const q=makeCollocationQuestion(row,'recall');
 assert.ok(q);assert.equal(q.mode,'recall');assert.equal(q.prompt,'做决定');assert.equal(q.example,'Please make a decision soon.');
 const bare={...row,sense:{...row.sense,example:'',examples:[]}};
 assert.equal(makeCollocationQuestion(bare,'cloze'),null);
 assert.equal(makeCollocationQuestion(bare,'recall')?.example,'');
 assert.equal(makeCollocationQuestion({...row,senseFingerprint:'old'},'recall'),null);
});

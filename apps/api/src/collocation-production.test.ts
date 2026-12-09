import test from 'node:test';
import assert from 'node:assert/strict';
import { productionHit,scoreCollocation,makeCollocationQuestion } from './collocation-quiz';
test('production records literal target use plus additional English words, not sentence correctness',()=>{
 assert.equal(productionHit('I must MAKE  A decision today.','make a decision'),true);
 assert.equal(productionHit('make a decision','make a decision'),false);
 assert.equal(productionHit('make a decision!','make a decision'),false);
 assert.equal(productionHit('I will remake a decision.','make a decision'),false);
 assert.equal(productionHit('I made a decision.','make a decision'),false);
 assert.equal(scoreCollocation('recall','make a decision','I will make a decision.'),false);
 assert.equal(scoreCollocation('production','make a decision','I will make a decision.'),true);
});
test('production can use a maintained chunk without an example',()=>{
 const row={id:'c',phrase:'take action',meaning:'采取行动',version:0,fingerprint:'f',senseFingerprint:'s',sourceExampleId:null,sense:{fingerprint:'s',example:'',part:'n.',examples:[]}};
 const question=makeCollocationQuestion(row,'production');
 assert.equal(question?.mode,'production');assert.equal(question?.prompt,'采取行动');assert.equal(question?.example,'');
 assert.equal(makeCollocationQuestion({...row,senseFingerprint:'old'},'production'),null);
});

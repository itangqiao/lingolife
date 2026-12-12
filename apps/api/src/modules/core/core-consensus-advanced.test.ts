import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advancedConsensusUnits,advancedConsensusSenses} from './core-consensus-advanced';
import {advancedConsensusTransfers} from './core-consensus-advanced-transfer';
import {coreReadingUnits} from '../reading/materials/core-reading-content';
import {includesExpression} from './core-vocabulary-growth';
import {examSources} from '../vocabulary/imports/exam-wordlist-import';
test('intermediate consensus extension adds 16 distinct heads, with two genuine practice domains each',()=>{
 const items=advancedConsensusUnits.flatMap(u=>u.items);
 assert.equal(advancedConsensusUnits.length,4);
 assert.deepEqual(advancedConsensusUnits.map(u=>u.level),['B1','B2','B1','B2']);
 assert.equal(items.length,16);
 assert.equal(new Set(items.map(i=>i.core!.headword)).size,16);
 const ids=new Set(advancedConsensusUnits.map(u=>u.id));
 const oldHeads=new Set(coreReadingUnits.filter(u=>!ids.has(u.id)).flatMap(u=>u.items.map(i=>i.core!.headword)));
 for(const unit of advancedConsensusUnits){
  assert.equal(unit.series!.reading.length,3);
  for(const i of unit.items){
   assert.ok(!oldHeads.has(i.core!.headword),i.core!.headword);
   assert.deepEqual(i.core!.sources,examSources.map(s=>s.id));
   assert.ok(advancedConsensusSenses[i.id]);
   assert.ok(unit.series!.reading.some(p=>includesExpression(p.en,i.phrase)),i.phrase);
   assert.equal(i.options[i.correct],i.phrase);
   const scenes=advancedConsensusTransfers.find(e=>e.itemId===i.id)!.scenes;
   assert.notEqual(scenes[0].domain,scenes[1].domain);
   assert.ok(scenes.every(s=>s.options[s.correct]===i.phrase&&s.sentence.includes('____')&&s.translation));
  }
 }
 assert.equal(new Set(Object.values(advancedConsensusSenses).map(s=>s.id)).size,16);
});

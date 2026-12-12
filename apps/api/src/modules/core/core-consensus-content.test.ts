import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consensusCoreUnits,consensusSenseKeys } from './core-consensus-content';
import { coreReadingUnits } from '../reading/materials/core-reading-content';
import { consensusTransferEntries } from './core-consensus-transfer';
import { includesExpression } from './core-vocabulary-growth';
import { examSources } from '../vocabulary/imports/exam-wordlist-import';
test('six-source consensus expansion introduces 24 distinct heads and retains earlier lesson identities',()=>{
 const items=consensusCoreUnits.flatMap(u=>u.items);
 assert.equal(consensusCoreUnits.length,6);assert.equal(items.length,24);
 assert.equal(new Set(items.map(i=>i.core!.headword)).size,24);
 const newIds=new Set(consensusCoreUnits.map(u=>u.id));
 const oldHeads=new Set(coreReadingUnits.filter(u=>!newIds.has(u.id)).flatMap(u=>u.items.map(i=>i.core!.headword)));
 for(const unit of consensusCoreUnits){
  assert.equal(unit.series!.reading.length,3);
  for(const i of unit.items){
   assert.ok(!oldHeads.has(i.core!.headword));
   assert.deepEqual(i.core!.sources,examSources.map(s=>s.id));
   assert.ok(consensusSenseKeys[i.id]);
   assert.ok(unit.series!.reading.some(p=>includesExpression(p.en,i.phrase)));
   assert.equal(i.options[i.correct],i.phrase);
   const scenes=consensusTransferEntries.find(e=>e.itemId===i.id)!.scenes;
   assert.notEqual(scenes[0].domain,scenes[1].domain);
   assert.ok(scenes.every(s=>s.options[s.correct]===i.phrase&&s.sentence.includes('____')&&s.translation));
  }
 }
 assert.equal(new Set(Object.values(consensusSenseKeys).map(s=>s.id)).size,24);
});

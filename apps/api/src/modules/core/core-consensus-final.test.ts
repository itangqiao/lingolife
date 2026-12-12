import {test} from 'node:test';
import assert from 'node:assert/strict';
import {finalConsensusUnits,finalConsensusSenses} from './core-consensus-final';
import {finalConsensusTransfers} from './core-consensus-final-transfer';
import {coreReadingUnits} from '../reading/materials/core-reading-content';
import {buildCoreGrowth,includesExpression} from './core-vocabulary-growth';
import {examSources} from '../vocabulary/imports/exam-wordlist-import';

test('final batch adds fifteen new headwords and a distinct ability sense of capacity',()=>{
 const ids=new Set(finalConsensusUnits.map(u=>u.id));
 const oldHeads=new Set(coreReadingUnits.filter(u=>!ids.has(u.id)).flatMap(u=>u.items.map(i=>i.core!.headword)));
 const items=finalConsensusUnits.flatMap(u=>u.items);
 assert.equal(items.length,16);
 assert.equal(new Set(items.map(i=>i.core!.headword)).size,16);
 assert.deepEqual(items.filter(i=>oldHeads.has(i.core!.headword)).map(i=>i.core!.headword),['capacity']);
 for(const unit of finalConsensusUnits){
  assert.equal(unit.series!.reading.length,3);
  for(const i of unit.items){
   assert.deepEqual(i.core!.sources,examSources.map(s=>s.id));
   assert.ok(finalConsensusSenses[i.id]);
   assert.ok(unit.series!.reading.some(p=>includesExpression(p.en,i.phrase)),i.phrase);
   assert.equal(i.options[i.correct],i.phrase);
   const scenes=finalConsensusTransfers.find(e=>e.itemId===i.id)!.scenes;
   assert.notEqual(scenes[0].domain,scenes[1].domain);
   assert.ok(scenes.every(s=>s.options[s.correct]===i.phrase&&s.sentence.includes('____')&&s.translation));
  }
 }
 const g=buildCoreGrowth([]);
 assert.equal(g.items.filter(w=>w.sources.length===6).length,60);
 const capacity=g.items.find(w=>w.headword==='capacity')!;
 assert.equal(capacity.senses.length,2);
 assert.ok(capacity.senses.some(s=>s.id==='capacity:n:ability'&&s.expressions.some(e=>e.phrase==='capacity to learn')));
 assert.ok(capacity.senses.some(s=>s.expressions.some(e=>e.phrase==='seating capacity')));
});

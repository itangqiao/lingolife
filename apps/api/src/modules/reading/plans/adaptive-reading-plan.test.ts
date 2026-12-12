import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adaptiveReadingUnits } from './adaptive-reading-content';
import { planCoreReading } from './adaptive-reading-plan';
import { buildCoreGrowth,includesExpression } from '../../core/core-vocabulary-growth';
import { readingContexts } from '../materials/core-reading-signals';
import { topicLesson } from '../../immersion/topic-vocabulary';
import type { readCoreGrowth } from '../../core/core-vocabulary-growth';
type Growth=Awaited<ReturnType<typeof readCoreGrowth>>;
function emptyGrowth():Growth{
 const g=buildCoreGrowth([]);
 return {...g,relations:{total:24,attempted:0,missed:0},transfer:{total:24,attempted:0,latestCorrect:0,missed:0},items:g.items.map(w=>({...w,senses:w.senses.map(s=>({...s,expressions:s.expressions.map(e=>({...e,transfer:[],relations:[]}))}))}))};
}
test('six coherent passages have two exact review anchors and two related extensions',()=>{
 assert.equal(adaptiveReadingUnits.length,6);
 for(const level of ['A2','B1','B2'])assert.equal(adaptiveReadingUnits.filter(u=>u.level===level).length,2);
 for(const unit of adaptiveReadingUnits){
  assert.equal(unit.items.filter(i=>i.id.startsWith('review:')).length,2);
  assert.equal(unit.items.filter(i=>i.id.startsWith('extend:')).length,2);
  assert.equal(unit.series!.reading.length,3);
  for(const item of unit.items){
   assert.ok(unit.series!.reading.some(p=>includesExpression(p.en,item.phrase)),unit.id+': '+item.phrase);
   assert.ok(readingContexts(unit.id,item.id,unit.level).length>0);
   assert.deepEqual(readingContexts(unit.id,item.id,unit.level==='A2'?'B1':'A2'),[]);
   if(item.id.startsWith('extend:'))assert.equal(item.core,undefined);
  }
  assert.ok(topicLesson(unit.level,unit.id).items.every(i=>!('correct' in i)));
 }
});
test('recommendation stays in selected level and prioritizes actual anchor misses',()=>{
 const g=emptyGrowth();
 const address=g.items.find(w=>w.headword==='address')!.senses.flatMap(s=>s.expressions).find(e=>e.phrase==='address the issue')!;
 address.latestCorrect=false;
 const plan=planCoreReading('B1',g,[],[],'consolidate');
 assert.equal(plan.recommended?.unitId,'b1:adaptive:deliveries:v1');
 assert.ok(plan.recommended?.targets.some(t=>t.phrase==='address the issue'&&t.sourceMisses===1));
 assert.equal(planCoreReading('A2',g,[],[]).recommended?.level,'A2');
 const cold=planCoreReading('A2',emptyGrowth(),[],[]);
 assert.ok(cold.recommended?.targets.every(t=>t.reason==='待首次检验'));
});
test('persisted passage results change recommendation without treating lookup as mastery',()=>{
 const g=emptyGrowth(),u=adaptiveReadingUnits.find(u=>u.id==='a2:adaptive:club:v1')!;
 const row={id:'a',unitId:u.id,level:u.level,answers:u.items.map(i=>i.correct),createdAt:new Date('2026-01-01')};
 const p=planCoreReading('A2',g,[row,row],[]);
 assert.equal(p.recommended?.unitId,'a2:adaptive:parcel:v1');
 assert.equal(p.alternatives[0].attempts,1);
 assert.equal(p.alternatives[0].correct,4);
 const lookup={unitId:u.id,itemId:u.items[0].id,level:u.level,kind:'lookup'};
 const q=planCoreReading('A2',g,[],[lookup]);
 const target=[q.recommended,...q.alternatives].find(x=>x?.unitId===u.id)!.targets[0];
 assert.equal(target.lookedUp,true);assert.equal(target.latestCorrect,null);
});

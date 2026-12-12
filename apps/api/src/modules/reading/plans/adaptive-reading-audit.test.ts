import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCoreReading } from './adaptive-reading-audit';
import { adaptiveReadingUnits } from './adaptive-reading-content';
import type { TopicUnit } from '../../immersion/topic-vocabulary-content';
const unit:TopicUnit={...adaptiveReadingUnits[0],items:[],series:{title:'test',episode:1,reading:[{en:"A cat, a dog. Cats run; a cat runs.",zh:'测试'}]}};
test('exact tokens retain unknown forms, blank imported definitions and conflicting evidence',()=>{
 const a=analyzeCoreReading(unit,[{text:'cat',mastery:'ACTIVE',meaning:'猫'},{text:'dog',mastery:'NEW',meaning:'狗'},{text:'run',mastery:'LEARNING',meaning:'跑'},{text:'cats',mastery:'NEW',meaning:''},{text:'A',mastery:'ACTIVE',meaning:'一个'},{text:'a',mastery:'NEW',meaning:'一个'}],[{headword:'cat',cefr:'A1',sourceId:'test'},{headword:'runs',cefr:'B2',sourceId:'test'},{headword:'runs',cefr:'A1',sourceId:'other'},{headword:'cats',cefr:'B1',sourceId:'test'}]);
 assert.equal(a.total,9);assert.equal(a.uniqueTotal,6);
 assert.deepEqual(a.counts,{active:2,developing:1,new:1,unassessed:5});
 assert.equal(a.sentenceCount,2);assert.equal(a.averageSentenceLength,4.5);
 assert.equal(a.longestSentence,5);
 assert.equal(a.aboveLevelTokens,1);
 assert.equal(a.words.find(w=>w.text==='runs')?.state,'unassessed');
 assert.deepEqual(a.words.find(w=>w.text==='runs')?.profileLevels,['A1','B2']);
 assert.equal(a.recordedPercent,44.4);
});
test('cold start does not claim knowledge, and all editorial target phrases occur',()=>{
 for(const u of adaptiveReadingUnits){
  const a=analyzeCoreReading(u,[]);
  assert.equal(a.counts.unassessed,a.total);
  assert.equal(a.recordedPercent,0);
  assert.equal(a.percentages.active,0);
  assert.equal(a.targetCount,a.targetTotal);
  assert.equal(a.targetCount,4);
  assert.ok(a.words.every(w=>w.profileLevels.length===0));
  assert.equal(a.words.reduce((n,w)=>n+w.count,0),a.total);
 }
});

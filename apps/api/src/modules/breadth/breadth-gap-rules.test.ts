import test from 'node:test';
import assert from 'node:assert/strict';
import {missingGlosses,missingAssociations,glossCoverage,summarizeGlossCoverage,summarizeBandQuality} from './breadth-gap-rules';
const sense={id:'s',part:'n.',meaning:'测试；含义',archivedAt:new Date(),fingerprint:'v1',mastery:'NEW',collocations:[]};
test('gloss gap preserves groups and excludes exact normalized archived matches',()=>{
 assert.deepEqual(missingGlosses('n. 测试;含义\nv. 测试\n不明词性','snapshot',[sense]).map(x=>[x.part,x.meaning]),[['v.','测试']]);
});
test('association gap respects original evidence, frequency threshold and version',()=>{
 const group={snapshotId:'x',headword:'word',pos:'NOUN',partners:[{relation:'verb',items:[{partner:'use',count:20,logDice:6},{partner:'take',count:15,logDice:7},{partner:'see',count:5,logDice:9}]}]};
 const c={phrase:'use a word',archivedAt:new Date(),senseFingerprint:'v1',corpusEvidence:{headword:'word',pos:'NOUN',relation:'verb',partner:'use'}};
 assert.deepEqual(missingAssociations([group],[{...sense,collocations:[c]}]).map(x=>x.partner),['take']);
 assert.deepEqual(missingAssociations([group],[{...sense,collocations:[{...c,senseFingerprint:'old'}]}]).map(x=>x.partner),['use','take']);
});

test('gloss gaps are filtered before display limiting, preserving later eligible candidates',()=>{
 const saved=Array.from({length:20},(_,i)=>({...sense,id:'s'+i,meaning:'释义'+i,archivedAt:i%2?null:new Date(0)}));
 const translation=[...saved.map(r=>'n. '+r.meaning),'v. 处理','n. 方案、计划','n. 计划、v. 策划'].join('\n');
 const gaps=missingGlosses(translation,'snapshot',saved);
 assert.deepEqual(gaps.map(r=>[r.part,r.meaning,r.sourceLine]),[['v.','处理','v. 处理'],['n.','方案、计划','n. 方案、计划']]);
 assert.equal(missingGlosses(Array.from({length:45},(_,i)=>'n. 释义'+i).join('\n'),'snapshot',saved).length,25);
});

test('reference coverage partitions parsed pairs, with active matches ahead of archived matches',()=>{
 const rows=[{...sense,meaning:'计划',archivedAt:null},{...sense,meaning:'计划'},{...sense,part:'v.',meaning:'安排'}];
 const result=glossCoverage('n. 计划\nv. 安排\nv. 处理\nn. 计划、v. 策划','snapshot',rows);
 assert.equal(result.candidates,3);assert.equal(result.active,1);assert.equal(result.archived,1);
 assert.deepEqual(result.missing.map(r=>r.meaning),['处理']);
 assert.deepEqual(missingGlosses('n. 计划\nv. 安排\nv. 处理','snapshot',rows),result.missing);
});
test('coverage summary separates absent references from references without explicit pairs',()=>{
 const empty={candidates:0,active:0,archived:0,missing:0};
 assert.deepEqual(summarizeGlossCoverage([
  {hasDictionary:false,referenceCoverage:empty},
  {hasDictionary:true,referenceCoverage:empty},
  {hasDictionary:true,referenceCoverage:{candidates:4,active:2,archived:1,missing:1}},
  {hasDictionary:true,referenceCoverage:{candidates:2,active:0,archived:0,missing:2}}
 ]),{wordsWithPairs:2,wordsWithoutPairs:1,candidates:6,active:2,archived:1,missing:3});
 assert.deepEqual(summarizeGlossCoverage([]),{wordsWithPairs:0,wordsWithoutPairs:0,candidates:0,active:0,archived:0,missing:0});
});

test('band quality includes unregistered and new words, excluding archived and stale personal material',()=>{
 const base={archivedAt:null,example:'A test.',fingerprint:'current',collocations:[{archivedAt:null,senseFingerprint:'current'}]};
 const result=summarizeBandQuality([
  {hasDictionary:true,hasCorpus:true},
  {hasDictionary:true,hasCorpus:false,word:{meaning:' ',mastery:'NEW',personalSenses:[{...base,archivedAt:new Date(0)}]}},
  {hasDictionary:false,hasCorpus:true,word:{meaning:'测试',mastery:'PASSIVE',personalSenses:[base,{...base,example:' ',collocations:[{archivedAt:null,senseFingerprint:'old'},{archivedAt:new Date(0),senseFingerprint:'current'}]}]}}
 ]);
 assert.deepEqual(result,{ranked:3,registered:2,known:1,withMeaning:1,withSenses:1,withExamples:1,withCollocations:1,withDictionary:2,withCorpus:2,activeSenses:2,sensesWithExamples:1,sensesWithCollocations:1});
 assert.equal(summarizeBandQuality([]).ranked,0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {missingGlosses,missingAssociations} from './breadth-gap-rules';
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

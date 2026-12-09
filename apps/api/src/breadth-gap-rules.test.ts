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

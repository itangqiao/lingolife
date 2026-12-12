import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceSnapshot, referencePart, canChangeWordIdentity, canDeleteWord } from './vocabulary-management';

test('only checksum-suffixed source snapshots are protected',()=>{
  assert.equal(sourceSnapshot('考研 ['+'a'.repeat(40)+']'),true);
  assert.equal(sourceSnapshot('雅思 ['+'b'.repeat(64)+']'),true);
  assert.equal(sourceSnapshot('雅思个人词库'),false);
});
test('POS completion requires exact headword and preserves all distinct reference labels',()=>{
  assert.equal(referencePart({normalized:'record',part:''},[
    {headword:'Record',pos:'v.'},{headword:'record',pos:'n.'},{headword:'record',pos:'n.'},{headword:'recorded',pos:'adj.'}
  ]),'n.; v.');
});
test('existing POS is never overwritten; missing or oversized reference is skipped',()=>{
  assert.equal(referencePart({normalized:'record',part:'n.'},[{headword:'record',pos:'v.'}]),'');
  assert.equal(referencePart({normalized:'record',part:''},[{headword:'records',pos:'n.'}]),'');
  assert.equal(referencePart({normalized:'record',part:''},[{headword:'record',pos:'a'.repeat(101)}]),'');
});
test('global removal requires default mastery and no protected references',()=>{
  const word={mastery:'NEW',_count:{banks:0,attempts:0,encounters:0,readingCaptures:0},reviewSchedule:null,missionAnswer:null};
  assert.equal(canDeleteWord(word,false),true);
  assert.equal(canDeleteWord({...word,mastery:'ACTIVE'},false),false);
  assert.equal(canDeleteWord({...word,_count:{...word._count,banks:1}},false),false);
  assert.equal(canDeleteWord({...word,_count:{...word._count,attempts:1}},false),false);
  assert.equal(canDeleteWord({...word,reviewSchedule:{}},false),false);
  assert.equal(canDeleteWord({...word,missionAnswer:{}},false),false);
  assert.equal(canDeleteWord(word,true),false);
});

test('custom membership alone allows correction; every learning reference protects identity',()=>{
  const base={mastery:'NEW',_count:{banks:2},reviewSchedule:null,missionAnswer:null};
  assert.equal(canChangeWordIdentity(base,false),true);
  assert.equal(canDeleteWord(base,false),false);
  for(const relation of ['attempts','encounters','readingCaptures','personalSenses','mediaCaptures','breadthDecisions','knownImportEntries']){
    assert.equal(canChangeWordIdentity({...base,_count:{banks:2,[relation]:1}},false),false,relation);
  }
  for(const change of [{mastery:'PASSIVE'},{reviewSchedule:{}},{missionAnswer:{}},{breadthState:{}}]){
    assert.equal(canChangeWordIdentity({...base,...change},false),false);
    assert.equal(canDeleteWord({...base,...change,_count:{banks:0}},false),false);
  }
  assert.equal(canChangeWordIdentity(base,true),false);
});

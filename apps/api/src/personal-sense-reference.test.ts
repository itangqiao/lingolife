import test from 'node:test';
import assert from 'node:assert/strict';
import { senseReference } from './personal-sense-reference';

const word={normalized:'record',part:'n.; v.',meaning:'记录',example:'I record the meeting.'};
test('reference profiles require exact normalized headword and preserve source-specific POS and level',()=>{
  const profiles=[
    {headword:' Record ',pos:'noun',cefr:'A2',sourceId:'a'},
    {headword:'record',pos:'noun',cefr:'A2',sourceId:'a'},
    {headword:'record',pos:'noun',cefr:'B1',sourceId:'b'},
    {headword:'record',pos:'verb',cefr:'B2',sourceId:'a'},
    {headword:'recorded',pos:'adjective',cefr:'B1',sourceId:'a'},
    {headword:'record',pos:'',cefr:'A1',sourceId:'a'}
  ];
  const result=senseReference(word,profiles,[]);
  assert.equal(result.profiles.length,3);
  assert.deepEqual(result.profiles.map(p=>[p.pos,p.cefr,p.sourceId]),[['noun','A2','a'],['noun','B1','b'],['verb','B2','a']]);
  assert.deepEqual(result.summary,{part:word.part,meaning:word.meaning,example:word.example});
});
test('shared sense audit requires all evidence and does not invent POS pairings',()=>{
  const base={id:'one',meaning:'记录',cefr:'B1',source:'https://example.org',evidence:'reference',reviewedAt:new Date('2026-01-01')};
  const result=senseReference(word,[],[base,{...base,id:'two',evidence:null},{...base,id:'three',meaning:' '}]);
  assert.equal(result.senses.length,2);
  assert.equal(result.senses[0].reviewed,true);
  assert.equal(result.senses[1].reviewed,false);
  assert.equal('pos' in result.senses[0],false);
  assert.deepEqual(result.profiles,[]);
});

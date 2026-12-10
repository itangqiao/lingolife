import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCurationReferences, groupCurationParts, mergeWordPartSummary, normalizeCurationItems, newCurationItems, dictionaryCurationCandidates } from './sense-curation';

const source={title:'Reference',version:'2026',sourceUrl:'https://example.org',attribution:'Example attribution'};
test('reference suggestions require exact normalized headwords and retain source-specific levels',()=>{
  const result=buildCurationReferences('record',[
    {headword:'Record',pos:'n.',cefr:'A2',sourceId:'a',source},
    {headword:'record',pos:'n.',cefr:'A2',sourceId:'a',source},
    {headword:'record',pos:'v.',cefr:'B1',sourceId:'b',source},
    {headword:'recorded',pos:'adj.',cefr:'B1',sourceId:'a',source}
  ],[
    {id:'1',meaning:'记录',cefr:'B1',source:'https://example.org/record',evidence:'dictionary',reviewedAt:new Date()},
    {id:'2',meaning:'录制',cefr:null,source:null,evidence:null,reviewedAt:null}
  ]);
  assert.equal(result.profiles.length,2);
  assert.deepEqual(result.profiles.map(p=>[p.pos,p.cefr,p.sourceId]),[['n.','A2','a'],['v.','B1','b']]);
  assert.deepEqual(result.senses.map(s=>s.reviewed),[false,true]);
});
test('part summaries append unique POS values and preserve the existing text',()=>{
  assert.equal(mergeWordPartSummary('n.','n.'),'n.');
  assert.equal(mergeWordPartSummary('n.','v.'),'n.; v.');
  assert.equal(mergeWordPartSummary('n.; v.','adj.'),'n.; v.; adj.');
  assert.equal(mergeWordPartSummary('','adv.'),'adv.');
  assert.equal(mergeWordPartSummary('vt./vi.','vi.'),'vt./vi.; vi.');
});
test('batch rows trim values, calculate stable fingerprints and reject duplicate pairs',()=>{
  const rows=normalizeCurationItems([
    {wordId:'w1',part:' n. ',meaning:' 书籍  ',example:'  I read.  '},
    {wordId:'w1',part:'v.',meaning:'预订'}
  ]);
  assert.equal(rows[0].part,'n.');
  assert.equal(rows[0].meaning,'书籍');
  assert.equal(rows[0].example,'I read.');
  assert.match(rows[0].fingerprint,/^[a-f0-9]{64}$/);
  const spaced=normalizeCurationItems([{wordId:'w2',part:' n.  ',meaning:'  phrase  with  spaces '}])[0];
  assert.equal(spaced.fingerprint,createHash('sha256').update(JSON.stringify(['n.','phrase  with  spaces'])).digest('hex'));
  assert.notEqual(rows[0].fingerprint,rows[1].fingerprint);
  assert.throws(()=>normalizeCurationItems([{wordId:'w',part:'n.',meaning:'book'},{wordId:'w',part:' n. ',meaning:' book '}]),/重复/);
  assert.throws(()=>normalizeCurationItems([{wordId:'w',part:'',meaning:'book'}]),/词性/);
});

test('summary updates group all parts by distinct word in a consistent order',()=>{
  const grouped=groupCurationParts([
    {wordId:'w2',part:'adj.'},
    {wordId:'w1',part:'n.'},
    {wordId:'w1',part:'v.'},
    {wordId:'w1',part:'n.'},
  ]);
  assert.deepEqual(grouped,[['w1',['n.','v.','n.']],['w2',['adj.']]]);
  assert.equal(grouped[0][1].reduce(mergeWordPartSummary,'adv.'),'adv.; n.; v.');
  assert.deepEqual(groupCurationParts([]),[]);
});

test('dictionary pairs reject punctuation-separated POS markers but preserve ordinary gloss groups',()=>{
 const rows=dictionaryCurationCandidates(['n. 计划/v. 策划','n. 计划／v. 策划','n. 计划、v. 策划','n. 计划：v. 策划','n. 计划（v. 策划）','n. 计划；方案','n. 计划/方案','n. 计划、方案'].join('\n'),'s');
 assert.deepEqual(rows.map(r=>r.meaning),['计划；方案','计划/方案','计划、方案']);
});
test('dictionary parsing caps interactive candidates but allows exhaustive audit',()=>{
 const translation=Array.from({length:25},(_,i)=>'n. 释义'+i).join('\n');
 assert.equal(dictionaryCurationCandidates(translation,'s').length,20);
 assert.equal(dictionaryCurationCandidates(translation,'s',{uncapped:true}).length,25);
});

test('normalized duplicate guard preserves stored fingerprints and distinct senses',()=>{
 assert.throws(()=>normalizeCurationItems([{wordId:'w',part:'n.',meaning:'a  plan'},{wordId:'w',part:'Ｎ．',meaning:'A plan'}]),/重复/);
 const rows=normalizeCurationItems([{wordId:'w',part:'Ｎ．',meaning:'计划'},{wordId:'w',part:'v.',meaning:'计划'},{wordId:'w',part:'n.',meaning:'方案'}]);
 assert.deepEqual(newCurationItems(rows,[{wordId:'w',part:'n.',meaning:'计划'}]),rows.slice(1));
 assert.equal(rows[0].fingerprint,createHash('sha256').update(JSON.stringify(['Ｎ．','计划'])).digest('hex'));
});

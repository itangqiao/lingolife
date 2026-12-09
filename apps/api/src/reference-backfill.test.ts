import test from 'node:test';
import assert from 'node:assert/strict';
import { referenceBackfill, type ReferenceWord } from './reference-backfill';

const profile={headword:'record',pos:'n.',cefr:'B1',sourceId:'ref',rowNumber:1,source:{title:'Reference',version:'1',sourceUrl:'https://example.org/ref',attribution:'Reference source'}};
const sense={id:'s1',meaning:'记录',cefr:'B1',source:'https://example.org/record',evidence:'Dictionary entry',reviewedAt:new Date('2026-01-01')};
const word:ReferenceWord={id:'w1',text:'Record',normalized:'record',part:'',meaning:'',lexemeKey:'record',lexeme:{text:'record',profiles:[profile],senses:[sense]}};
test('only exact, attributable references can populate empty fields',()=>{
  const result=referenceBackfill(word);
  assert.deepEqual(result.suggestions.map(s=>[s.field,s.value]),[['part','n.'],['meaning','记录']]);
  assert.equal(result.suggestions[0].sources[0].id,'ref:1');
  assert.match(result.suggestions[1].token,/^[a-f0-9]{64}$/);
  assert.deepEqual(referenceBackfill({...word,part:'v.',meaning:'人工释义'}).suggestions,[]);
  assert.deepEqual(referenceBackfill({...word,lexeme:{...word.lexeme!,text:'recorded'}}).suggestions,[]);
});
test('unreviewed, ambiguous or unsafe references remain manual',()=>{
  const result=referenceBackfill({...word,lexeme:{...word.lexeme!,profiles:[{...profile,headword:'records'}],senses:[{...sense,reviewedAt:null}]}});
  assert.equal(result.suggestions.length,0);
  assert.equal(result.gaps.length,2);
  const ambiguous=referenceBackfill({...word,lexeme:{...word.lexeme!,senses:[sense,{...sense,id:'s2',meaning:'录制'}]}});
  assert.equal(ambiguous.suggestions.some(s=>s.field==='meaning'),false);
  const unsafe=referenceBackfill({...word,lexeme:{...word.lexeme!,senses:[{...sense,source:'javascript:alert(1)'}]}});
  assert.equal(unsafe.suggestions.some(s=>s.field==='meaning'),false);
});
test('tokens remain stable across source ordering and change when evidence changes',()=>{
  const p2={...profile,rowNumber:2,pos:'v.'};
  const a=referenceBackfill({...word,lexeme:{...word.lexeme!,profiles:[profile,p2]}});
  const b=referenceBackfill({...word,lexeme:{...word.lexeme!,profiles:[p2,profile]}});
  assert.equal(a.suggestions[0].token,b.suggestions[0].token);
  const changed=referenceBackfill({...word,lexeme:{...word.lexeme!,profiles:[{...profile,source:{...profile.source,version:'2'}},p2]}});
  assert.notEqual(a.suggestions[0].token,changed.suggestions[0].token);
});

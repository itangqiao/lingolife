import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv, parseProfile, profileSources } from '../imports/vocabulary-profile-import';
import { profileText } from './vocabulary-profile';
import type { MorphToken } from '../../../shared/english-morphology';
test('both pinned CSV sources retain all original records and levels',()=>{
 const counts:Record<string,number>={};
 for(const s of profileSources){
  const bytes=readFileSync(resolve(__dirname,'../../../../../../packages/db/content/cefr',s.file));
  const rows=parseProfile(bytes,s);
  assert.equal(rows.length,s.expected);
  for(const row of rows)counts[row.cefr]=(counts[row.cefr]||0)+1;
  assert.throws(()=>parseProfile(Buffer.concat([bytes,Buffer.from('\n')]),s));
 }
 assert.deepEqual(counts,{A1:1164,A2:1411,B1:2446,B2:2778,C1:1111,C2:1025});
});
test('CSV parser preserves quoted commas, quotes and line breaks',()=>{
 assert.deepEqual(parseCsv('word,pos,CEFR,notes\r\n"two, words",noun,A1,"one ""quote""\nline"\r\n'),[['word','pos','CEFR','notes'],['two, words','noun','A1','one "quote"\nline']]);
 assert.throws(()=>parseCsv('a,"unclosed'));
});
test('word/POS audit distinguishes ambiguity from higher-only and unlisted forms',()=>{
 const result=profileText('run run abstract cats dog',[
  {lexemeKey:'run',cefr:'A1',pos:'verb',sourceId:'fixture'},
  {lexemeKey:'run',cefr:'B2',pos:'noun',sourceId:'fixture'},
  {lexemeKey:'abstract',cefr:'B2',pos:'adjective',sourceId:'fixture'},
  {lexemeKey:'cat',cefr:'A1',pos:'noun',sourceId:'fixture'},
  {lexemeKey:'dog',cefr:'A1',pos:'noun',sourceId:'fixture'}
 ],'A2',['run','run','abstract','cats','dog'].map(text=>({text,lemma:null,pos:null,tags:[]})));
 assert.equal(result.total,5);assert.equal(result.ambiguous,2);assert.equal(result.above,1);assert.equal(result.unlisted,1);assert.equal(result.atOrBelow,1);
 assert.equal(result.top.find(w=>w.text==='cats')?.status,'unlisted');
});

test('inferred lemma uses compatible POS, but exact source wins and mixed levels remain ambiguous',()=>{
 const tokens:MorphToken[]=[{text:'cats',lemma:'cat',pos:'noun',tags:['Noun','Plural']},{text:'walked',lemma:'walk',pos:'verb',tags:['Verb','PastTense']},{text:'runs',lemma:'run',pos:'verb',tags:['Verb']},{text:'run',lemma:null,pos:'verb',tags:['Verb']}];
 const report=profileText('cats walked runs run',[
 {lexemeKey:'cat',cefr:'A1',pos:'noun',sourceId:'fixture'},
 {lexemeKey:'walk',cefr:'A1',pos:'noun',sourceId:'fixture'},
 {lexemeKey:'runs',cefr:'B2',pos:'noun',sourceId:'fixture'},
 {lexemeKey:'run',cefr:'A1',pos:'verb',sourceId:'fixture'},
 {lexemeKey:'run',cefr:'B2',pos:'noun',sourceId:'fixture'}
 ],'A2',tokens);
 assert.equal(report.total,4);assert.equal(report.inferred,1);assert.equal(report.exact,2);
 assert.equal(report.atOrBelow,1);assert.equal(report.above,1);assert.equal(report.ambiguous,1);assert.equal(report.unlisted,1);
 assert.equal(report.lemmaExamples[0].lemma,'cat');
});
import test from 'node:test';
import assert from 'node:assert/strict';
import {countKnownVocabulary,assessmentGrowth,type AssessmentPoint} from './assessment-growth';
test('same vocabulary counting method preserves explicit known forms and merged roots',()=>{
 const evidence=new Map([['go',{known:true}],['went',{known:true}],['new',{known:false}],['take off',{known:true}],['well-known',{known:true}]]);
 assert.deepEqual(countKnownVocabulary(evidence,new Map([['went','go']])),{knownForms:3,headwordEstimate:2});
});
const point=(id:string,extra:Partial<AssessmentPoint>={}):AssessmentPoint=>({id,level:'B1',strategy:'full',startedAt:new Date('2026-12-01T00:00:00Z'),tokenCount:100,exactCoverage:70,wpm:100,correct:2,total:4,knownFormsAtStart:2100,headwordsAtStart:2000,vocabularyMethod:'lexical-v1',...extra});
test('same level and strategy compare chronological snapshots, including negative changes',()=>{
 const rows=assessmentGrowth([point('b',{startedAt:new Date('2026-12-02'),knownFormsAtStart:2200,headwordsAtStart:2090,exactCoverage:80,wpm:90,correct:3}),point('a'),point('c',{strategy:'scan'}),point('d',{level:'B2'})]);
 const full=rows.find(g=>g.level==='B1'&&g.strategy==='full')!;
 assert.deepEqual(full.points.map(p=>p.id),['a','b']);
 assert.deepEqual(full.delta,{knownForms:100,headwords:90,coverage:10,wpm:-10,accuracy:25});
 assert.equal(rows.length,3);assert.equal(rows.find(g=>g.strategy==='scan')!.delta,null);
});
test('missing, incompatible or malformed snapshots stay unpaired; zero observed vocabulary is valid',()=>{
 assert.deepEqual(assessmentGrowth([point('a',{knownFormsAtStart:null}),point('b',{vocabularyMethod:'old'}),point('c',{headwordsAtStart:3000}),point('d',{total:0})]),[]);
 const rows=assessmentGrowth([point('zero',{knownFormsAtStart:0,headwordsAtStart:0})]);assert.equal(rows[0].points[0].headwordsAtStart,0);assert.equal(rows[0].delta,null);
});

test('scan snapshots retain coverage and score while speed is unavailable',()=>{const r=assessmentGrowth([point('a',{strategy:'scan',wpm:999}),point('b',{strategy:'scan',wpm:null,startedAt:new Date('2026-12-02'),correct:4})])[0];assert.deepEqual(r.points.map(p=>p.wpm),[null,null]);assert.equal(r.delta?.wpm,null);assert.equal(r.delta?.accuracy,50)});

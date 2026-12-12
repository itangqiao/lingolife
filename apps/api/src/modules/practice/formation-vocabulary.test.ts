import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeFormation,candidateBases,type AnalysisWord} from './formation-vocabulary';
const word=(text:string,mastery='NEW'):AnalysisWord=>({id:text,text,normalized:text,part:'',meaning:'释义',mastery});
test('candidate generation is bounded, supports y and e changes, avoids partial strings',()=>{
 assert.deepEqual(candidateBases('rewrite','formation-v1-re'),['write']);
 assert.ok(candidateBases('happiness','formation-v1-ness').includes('happy'));
 assert.ok(candidateBases('activity','formation-v1-ity').includes('active'));
 assert.deepEqual(candidateBases('x rework','formation-v1-re'),[]);
 assert.deepEqual(candidateBases('go','formation-v1-re'),[]);
});
test('derived scope only, base can be global, explicit evidence wins and no unrecorded guessed bases',()=>{
 const words=['develop','development','work','rework','care','careless','kindness'].map(x=>word(x));
 const r=analyzeFormation(words,new Set(['development','rework','careless','kindness']),[],[]);
 assert.equal(r.matchedWords,3);
 assert.equal(r.rows.filter(x=>x.derived==='development').length,1);
 assert.equal(r.rows.find(x=>x.derived==='development')?.source,'course');
 assert.equal(r.rows.find(x=>x.derived==='rework')?.source,'candidate');
 assert.ok(!r.rows.some(x=>x.derived==='kindness'));
});
test('unanswered transfer targets are withheld; answered first transfer evidence is explicit',()=>{
 const words=['happy','happiness','lonely','loneliness'].map(x=>word(x));
 const scope=new Set(words.map(x=>x.id));
 assert.ok(!analyzeFormation(words,scope,[],[]).rows.some(x=>x.derived==='loneliness'));
 const result=analyzeFormation(words,scope,[{questionId:'formation-v1-ness',correct:false},{questionId:'formation-v1-ness',correct:true}],[{lessonId:'formation-v1-ness',firstExposure:true,correct:false,expected:'loneliness'}]);
 assert.equal(result.rows.find(x=>x.derived==='loneliness')?.source,'transfer');
 assert.equal(result.summaries[0].lessonId,'formation-v1-ness');
 assert.equal(result.summaries[0].latest,false);assert.equal(result.summaries[0].passed,true);assert.equal(result.summaries[0].firstTransfer,false);
});

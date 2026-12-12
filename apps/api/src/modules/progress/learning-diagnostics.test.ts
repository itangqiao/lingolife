import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildLearningDiagnostics} from './learning-diagnostics';
import {topicUnits} from '../immersion/topic-vocabulary-content';
const u=topicUnits.find(u=>u.id==='a1:topic-first-day:01:v1')!;
const answers=u.items.map(i=>i.correct),analysisAnswers=u.argument!.questions.map(q=>q.correct);
const row={id:'valid',unitId:u.id,level:'A1',answers,correct:answers.length,total:answers.length,analysisAnswers,analysisCorrect:analysisAnswers.length,analysisTotal:analysisAnswers.length,createdAt:new Date('2026-12-01')};
const grammar={id:'g',unitId:'a1:spiral-cafe:01:v1',level:'A1',question:0,selected:1,correct:false,createdAt:new Date('2026-12-02')};
test('cold start exposes three independently actionable first checks',()=>{
 const d=buildLearningDiagnostics('A1',[],[]);
 assert.equal(d.evidence.vocabulary.assessed,0);assert.equal(d.evidence.reading.assessed,0);assert.equal(d.evidence.grammar.assessed,0);
 assert.equal(d.recommendations.length,3);assert.ok(d.recommendations.every(x=>x.kind==='new'&&topicUnits.some(u=>u.id===x.unitId&&u.level==='A1')));
});
test('latest valid evidence excludes cross-level, invalid and duplicate attempts',()=>{
 const bad={...row,id:'bad',answers:[99],analysisAnswers:[99],createdAt:new Date('2026-12-03')};
 const wrong={...row,id:'miss',analysisAnswers:analysisAnswers.map((n,i)=>i===0?(n+1)%3:n),analysisCorrect:analysisAnswers.length-1,createdAt:new Date('2026-12-02')};
 const d=buildLearningDiagnostics('A1',[row,row,bad,wrong,{...row,id:'foreign',level:'A2'}],[grammar,grammar,{...grammar,id:'foreign',level:'A2'}]);
 assert.equal(d.evidence.vocabulary.assessed,1);assert.equal(d.evidence.vocabulary.attempts,2);assert.equal(d.evidence.vocabulary.correct,4);
 assert.equal(d.evidence.reading.assessed,4);assert.equal(d.evidence.reading.missed,1);
 assert.equal(d.evidence.grammar.assessed,1);assert.equal(d.evidence.grammar.missed,1);
 const reading=d.recommendations.find(x=>x.type==='reading')!;
 assert.equal(reading.kind,'transfer');assert.equal(reading.unitId,'a1:topic-first-day:02:v1');
 assert.equal(d.recommendations.find(x=>x.type==='grammar')?.kind,'retry');
 assert.equal(d.recommendations.at(-1)?.kind,'new');
 assert.equal(buildLearningDiagnostics('C2',[row],[grammar]).evidence.vocabulary.assessed,0);
});
test('legacy vocabulary-only submissions do not erase reading results',()=>{
 const legacy={...row,id:'legacy',analysisAnswers:null,analysisCorrect:null,analysisTotal:null,createdAt:new Date('2026-12-03')};
 const d=buildLearningDiagnostics('A1',[row,legacy],[grammar,{...grammar,id:'recovered',selected:0,correct:true,createdAt:new Date('2026-12-03')}]);
 assert.equal(d.evidence.reading.correct,4);assert.equal(d.evidence.grammar.missed,0);
 assert.equal(d.recommendations.find(x=>x.type==='grammar')?.kind,'new');
});

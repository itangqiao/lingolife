import {test} from 'node:test';
import assert from 'node:assert/strict';
import {learningDiagnostics} from './learning-diagnostics';
test('diagnostics keep evidence level-scoped and recommendations grounded in latest valid attempts',async()=>{
 const calls:any[]=[];
 const db:any={
  topicVocabularyAttempt:{findMany:async(args:any)=>{calls.push(['vocab',args]);return [
   {id:'new-invalid',unitId:'a1:topic-first-day:01:v1',level:'A1',answers:[99],correct:0,total:4,createdAt:new Date('2026-12-03')},
   {id:'old-valid',unitId:'a1:topic-first-day:01:v1',level:'A1',answers:[1,0,2,1],correct:4,total:4,createdAt:new Date('2026-12-02')},
   {id:'wrong-level',unitId:'a2:core-community:01:v1',level:'A2',answers:[0],correct:0,total:1,createdAt:new Date('2026-12-03')}
  ]}},
  spiralGrammarAttempt:{findMany:async(args:any)=>{calls.push(['grammar',args]);return [
   {id:'g1',unitId:'a1:spiral-cafe:01:v1',level:'A1',question:0,selected:1,correct:false,createdAt:new Date('2026-12-03')},
   {id:'g2',unitId:'a1:spiral-cafe:01:v1',level:'A1',question:0,selected:0,correct:true,createdAt:new Date('2026-12-02')}
  ]}}
 };
 const report=await learningDiagnostics(db,'A1');
 assert.deepEqual(calls.map(x=>x[1].where.level),['A1','A1']);
 assert.deepEqual(report.evidence.vocabulary,{assessed:1,total:2,attempts:2,correct:4,questions:4});
 assert.deepEqual(report.evidence.grammar,{assessed:1,correct:0,missed:1,lessons:1});
 assert.equal(report.vocabulary[0].latest?.correct,4);
 assert.ok(report.recommendations.some(x=>x.type==='grammar'&&x.count===1));
 assert.equal(report.reading.length,0);
 assert.ok(report.notice.includes('不合成为 CEFR'));
});

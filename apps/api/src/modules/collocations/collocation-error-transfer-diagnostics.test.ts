import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeErrorTransfer } from './collocation-error-transfer-diagnostics';
const base={ruleId:'need',ruleLabel:'need to',category:'grammar',level:'A2'};
const row=(id:string,questionId:string,correct:boolean|null,day:number)=>({...base,id,questionId,correct,answeredAt:correct===null?null:new Date(Date.UTC(2026,11,day))});
test('cross-question relapse requires a previous success and distinct question',()=>{
 const report=summarizeErrorTransfer([row('d','b',false,4),row('a','a',true,1),row('b','a',false,2),row('c','a',true,3),row('e','c',null,5)]);
 const score=report.rules[0];
 assert.equal(score.attempts,4);assert.equal(score.distinctQuestions,2);assert.equal(score.repeatedQuestionAttempts,2);
 assert.equal(score.crossContextRetests,1);assert.equal(score.crossContextMisses,1);assert.equal(score.recurrenceRate,1);
 assert.equal(report.summary.latestMissed,1);
});
test('no qualifying retest is missing evidence rather than zero recurrence',()=>{
 const report=summarizeErrorTransfer([row('a','a',true,1),row('b','a',false,2)]);
 assert.equal(report.rules[0].recurrenceRate,null);
 assert.equal(summarizeErrorTransfer([]).summary.attempts,0);
});

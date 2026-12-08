import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizePersonalDiagnostics } from './personal-sense-diagnostics';
const now=new Date('2026-12-09T00:00:00Z');
const first={id:'a',wordId:'w',part:'n.',meaning:'书籍',example:'Read a book.',mastery:'LEARNING',reviewDueAt:new Date('2026-12-08'),word:{text:'book'},reviewLogs:[{rating:1,reviewedAt:now}]};
const second={...first,id:'b',part:'v.',meaning:'预订',example:'',mastery:'NEW',reviewDueAt:null,reviewLogs:[]};
test('diagnostics separates coverage, manual mastery, quiz and review evidence',()=>{
 const report=summarizePersonalDiagnostics([first,second],[
  {senseId:'a',kind:'meaning',correct:true,answeredAt:now},
  {senseId:'a',kind:'meaning',correct:false,answeredAt:new Date('2026-12-08')},
  {senseId:'a',kind:'blank',correct:false,answeredAt:now},
  {senseId:'b',kind:'meaning',correct:null,answeredAt:null}
 ],[{kind:'meaning',correct:true,_count:{_all:1}},{kind:'meaning',correct:false,_count:{_all:1}},{kind:'blank',correct:false,_count:{_all:1}}],3,3,2,now);
 assert.equal(report.wordsWithoutSenses,2);
 assert.equal(report.mastery.LEARNING,1);
 assert.deepEqual(report.skills.map(s=>[s.accuracy,s.recentWrong]),[[.5,0],[0,1]]);
 assert.deepEqual(report.review,{due:1,fresh:0,upcoming:0,missingExample:1,reviewed:1,forgotten:1,events:3});
 assert.equal(report.priorities[0].id,'a');
 assert.deepEqual(report.priorities[0].reasons,['due','blank-wrong','forgotten']);
 assert.deepEqual(report.priorities[1].reasons,['missing-example']);
});
test('empty diagnosis is unassessed and never invents accuracy',()=>{
 const report=summarizePersonalDiagnostics([],[],[],0,0,0,now);
 assert.deepEqual(report.skills.map(s=>s.accuracy),[null,null]);
 assert.equal(report.priorityCount,0);
 assert.equal(report.senses,0);
});

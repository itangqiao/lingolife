import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeMemoryEvidence, summarizePersonalDiagnostics } from './personal-sense-diagnostics';
const now=new Date('2026-12-09T00:00:00Z');
const first={id:'a',wordId:'w',part:'n.',meaning:'书籍',example:'Read a book.',mastery:'LEARNING',reviewDueAt:new Date('2026-12-08'),word:{text:'book',normalized:'book',lexemeKey:null},reviewLogs:[{rating:1,reviewedAt:now}]};
const second={...first,id:'b',part:'v.',meaning:'预订',example:'',mastery:'NEW',reviewDueAt:null,reviewLogs:[]};
test('diagnostics separates coverage, manual mastery, quiz and review evidence',()=>{
 const report=summarizePersonalDiagnostics([first,second],[
  {senseId:'a',kind:'meaning',correct:true,answeredAt:now},
  {senseId:'a',kind:'meaning',correct:false,answeredAt:new Date('2026-12-08')},
  {senseId:'a',kind:'blank',correct:false,answeredAt:now},
  {senseId:'b',kind:'meaning',correct:null,answeredAt:null}
 ],[{kind:'meaning',correct:true,_count:{_all:1}},{kind:'meaning',correct:false,_count:{_all:1}},{kind:'blank',correct:false,_count:{_all:1}}],3,3,2,now);
 assert.equal(report.wordsWithoutSenses,2);
 assert.equal(Object.hasOwn(report,'recurrence'),false);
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

test('memory risk uses FSRS retrievability and separates unreviewed cards',()=>{
 const report=summarizeMemoryEvidence([
  {id:'a',text:'forget',part:'v.',meaning:'忘记',stability:2,difficulty:8,retrievability:.62,elapsedDays:4,scheduledDays:2,reps:4,lapses:2,lastReviewedAt:new Date('2026-12-05'),dueAt:new Date('2026-12-07')},
  {id:'b',text:'retain',part:'v.',meaning:'保持',stability:12,difficulty:4,retrievability:.94,elapsedDays:1,scheduledDays:12,reps:3,lapses:0,lastReviewedAt:new Date('2026-12-08'),dueAt:new Date('2026-12-20')},
  {id:'c',text:'approach',part:'v.',meaning:'接近',stability:5,difficulty:6,retrievability:.82,elapsedDays:5,scheduledDays:5,reps:2,lapses:1,lastReviewedAt:new Date('2026-12-04'),dueAt:new Date('2026-12-10')}
 ],4,now);
 assert.equal(report.reviewed,3);
 assert.equal(report.new,1);
 assert.equal(report.targetRetention,.9);
 assert.equal(report.belowTarget,2);
 assert.equal(report.critical,1);
 assert.equal(report.atTarget,1);
 assert.equal(report.overdue,1);
 assert.equal(report.riskItems[0].id,'a');
 assert.equal(report.riskItems[0].risk,'critical');
 assert.equal(report.riskItems[0].overdueDays,2);
 assert.equal(report.medianStabilityDays,5);
 assert.equal(report.meanDifficulty,6);
 assert.equal(report.totalLapses,3);
});
test('no review history yields no invented recall probability',()=>{
 const report=summarizeMemoryEvidence([],3,now);
 assert.equal(report.reviewed,0);
 assert.equal(report.new,3);
 assert.equal(report.meanRetrievability,null);
 assert.equal(report.medianStabilityDays,null);
 assert.equal(report.riskItems.length,0);
});

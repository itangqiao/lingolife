import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { legacyHistoryEvidence, makeActivityWeek, parseLearningHistory } from './learning-history';
test('seven local calendar days, including empty days and distinct practice and review totals',()=>{
  const now=new Date('2026-12-06T17:00:00Z');
  const days=makeActivityWeek(now,'Asia/Singapore',[
    {createdAt:new Date('2026-12-06T15:59:59Z'),kind:'review'},
    {createdAt:new Date('2026-12-06T16:00:00Z'),kind:'choice'},
    {createdAt:new Date('2026-11-30T15:59:59Z'),kind:'review'},
    {createdAt:new Date('2026-12-06T18:00:00Z'),kind:'review'}
  ],[{date:'2026-12-06',practice:2,review:3}]);
  assert.equal(days.length,7);assert.equal(days[0].date,'2026-12-01');
  assert.deepEqual(days[5],{date:'2026-12-06',practice:2,review:4});
  assert.deepEqual(days[6],{date:'2026-12-07',practice:1,review:0});
});
test('legacy summaries preserve real schedules and reject invalid dates without inventing attempts',()=>{
  const history=parseLearningHistory({state:{words:[{word:' Run ',reviewStep:2,reviews:3,reviewDue:'2026-12-07T00:00:00Z'},{word:'bad',reviewDue:'invalid'}],practice:{completed:6,correct:8,mistakes:{run:2,walk:0}},missionAnswers:{run:'I run.'},chapter:3,alex:55,mia:70,choices:2,activity:{'2026-12-06':{practice:3,review:2},'2026-02-30':{practice:7}}}});
  assert.equal(history.reviews.length,1);assert.equal(history.reviews[0].normalized,'run');assert.equal(history.reviews[0].reviews,3);
  assert.equal(history.correct,6);assert.deepEqual(history.mistakes,['run']);assert.deepEqual(history.missions,[{normalized:'run',answer:'I run.'}]);
  assert.equal(history.journey.sceneIndex,2);assert.deepEqual(history.daily,[{date:'2026-12-06',practice:3,review:2}]);
});
test('week stays seven calendar days at a daylight saving transition',()=>{
  const days=makeActivityWeek(new Date('2026-11-01T16:00:00Z'),'America/New_York',[]);
  assert.equal(days[0].date,'2026-10-26');assert.equal(days[6].date,'2026-11-01');
});

test('empty legacy defaults do not count as history, while independent summaries and journey progress do',()=>{
  const evidence=(state:unknown)=>legacyHistoryEvidence(parseLearningHistory({state}));
  const empty={summary:false,journey:false};
  assert.deepEqual(evidence({words:[{word:'run'}]}),empty);
  assert.deepEqual(evidence({chapter:1,spatialIndex:0,alex:45,mia:30,choices:0,activity:{'2026-12-11':{practice:0}}}),empty);
  assert.deepEqual(evidence({alex:-1,mia:1.5,practice:{correct:3},activity:{invalid:{practice:1}}}),empty);
  for(const state of [{practice:{completed:1}},{chats:1},{activity:{'2026-12-11':{review:1}}}]){
    assert.deepEqual(evidence(state),{summary:true,journey:false});
  }
  for(const state of [{chapter:2},{spatialIndex:1},{choices:1},{alex:0},{mia:40}]){
    assert.deepEqual(evidence(state),{summary:false,journey:true});
  }
});

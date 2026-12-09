import test from 'node:test';
import assert from 'node:assert/strict';
import {activityDate,paceSummary,coverageSeries} from './breadth-analytics';
test('pace uses UTC+8 boundaries, distinct words and actual promotion events',()=>{
 const now=new Date('2026-12-09T01:00:00Z');
 const event=(wordId:string,t:string,action='known',before='NEW',after='PASSIVE')=>({wordId,createdAt:new Date(t),action,before,after});
 const events=[event('a','2026-12-02T15:59:59Z'),event('a','2026-12-02T16:00:00Z'),event('a','2026-12-02T16:01:00Z','known','PASSIVE'),event('a','2026-12-09T00:00:00Z'),event('b','2026-12-09T00:01:00Z','later','NEW','NEW'),event('c','2026-12-09T02:00:00Z')];
 assert.equal(activityDate(events[1].createdAt),'2026-12-03');
 assert.deepEqual(paceSummary(events,now,7),{days:7,activeDays:2,actions:4,uniqueWords:2,uniquePromoted:1,promotionEvents:2,dailyWords:3,perCalendarDay:0.4,perActiveDay:1.5});
 assert.equal(paceSummary([],now,7).perActiveDay,null);
});
test('coverage isolates article versions and denominators, sorts start time, rejects invalid counts',()=>{
 const base={passageId:'p',passageDigest:'v1',title:'Article',level:'B1',tokenCount:10,exactKnown:5,mappedKnown:1,startedAt:new Date('2026-12-01T01:00:00Z')};
 const rows=[{...base,id:'b',startedAt:new Date('2026-12-02T01:00:00Z'),exactKnown:7},{...base,id:'a'},{...base,id:'c',passageDigest:'v2'},{...base,id:'d',tokenCount:20},{...base,id:'bad',exactKnown:10}];
 const series=coverageSeries(rows);assert.equal(series.length,3);assert.deepEqual(series[0].points.map(p=>[p.id,p.exact,p.withForms]),[['a',50,60],['b',70,80]]);assert.equal(series[0].delta,20);assert.equal(series[1].delta,null);
});

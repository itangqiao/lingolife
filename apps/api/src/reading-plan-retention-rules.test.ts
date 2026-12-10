import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRetentionCohort,retentionWindows,summarizeRetention} from './reading-plan-retention-rules';
const start=new Date('2026-10-01T00:00:00Z'),at=(d:number)=>new Date(start.getTime()+d*86400000);
const member=(id:string,d=0)=>({id,text:id,promotionAt:at(d).toISOString()});
const hit=(wordId:string,days:number,d:number,correct:boolean)=>({wordId,days,at:at(d),correct});
test('cohort must be complete, distinct and frozen',()=>{
 const raw=[member('a'),member('b',1)];
 assert.deepEqual(parseRetentionCohort(raw,2,at(2)),raw);
 assert.equal(parseRetentionCohort(raw,3,at(2)),null);
 assert.equal(parseRetentionCohort([raw[0],raw[0]],2,at(2)),null);
 assert.equal(parseRetentionCohort(raw,2,at(0)),null);
 assert.equal(parseRetentionCohort(undefined,0,at(2)),null);
 assert.deepEqual(parseRetentionCohort([],0,at(2)),[]);
});
test('not due, awaiting and missed observation window are distinct from recall failure',()=>{
 const cohort=[member('a'),member('b',3)];
 const r=summarizeRetention(cohort,[hit('a',7,7,false)],at(8));
 assert.deepEqual(r.rows[0],{days:7,windowDays:7,eligible:1,notDue:1,tested:1,correct:0,missed:1,awaiting:0,unobserved:0,rate:0});
 assert.equal(r.rows[1].rate,null);
 const later=summarizeRetention(cohort,[],at(15));
 assert.equal(later.rows[0].unobserved,1);assert.equal(later.rows[0].awaiting,1);assert.equal(later.rows[0].rate,null);
});
test('first review wins; retry and out-of-window evidence are excluded',()=>{
 const r=summarizeRetention([member('a')],[hit('a',7,6,true),hit('a',7,8,true),hit('a',7,7,false),hit('a',7,14,true),hit('a',14,14,true),hit('a',30,30,true),hit('other',7,7,true)],at(30));
 assert.equal(r.rows[0].missed,1);assert.equal(r.rows[0].rate,0);assert.equal(r.rows[1].rate,100);assert.equal(r.rows[2].rate,100);
 assert.equal(retentionWindows([member('a')],at(29)).length,2);
});
test('rate denominator includes only tested words',()=>{
 const r=summarizeRetention([member('a'),member('b'),member('c')],[hit('a',7,7,true),hit('b',7,8,false),hit('c',7,16,true)],at(20));
 assert.equal(r.rows[0].rate,50);assert.equal(r.rows[0].tested,2);assert.equal(r.rows[0].unobserved,1);assert.equal(r.rows[1].rate,null);
});

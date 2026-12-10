import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRetentionCohort,retentionWindows,summarizeRetention,retentionFailures,reinforcementSummary,mergeRetentionFailures,jointReviewCandidates,dailyJointReviewBudget} from './reading-plan-retention-rules';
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

test('deduplicate failed windows and preserve first failure despite retry',()=>{
 const cohort=[member('a'),member('b'),member('c')];
 const failures=retentionFailures(cohort,[hit('a',7,7,false),hit('a',7,8,true),hit('a',14,14,false),hit('b',7,7,true),hit('c',7,7,false)],at(20));
 assert.deepEqual(failures.map(f=>[f.wordId,f.days]),[['a',[7,14]],['c',[7]]]);
 const r=reinforcementSummary(cohort,failures,[{wordId:'a',at:at(14.5),correct:true},{wordId:'c',at:at(8),correct:true}],[{id:'a',text:'a',meaning:'一'},{id:'c',text:'c',meaning:'三'}],at(20));
 assert.equal(r.failed,2);assert.equal(r.confirmed,1);assert.equal(r.pending,1);assert.deepEqual(r.batch,['a']);assert.equal(r.items[0].status,'awaiting-retest');
});
test('missing words and meanings excluded from bounded batch',()=>{
 const cohort=Array.from({length:14},(_,i)=>member('w'+i));
 const failures=retentionFailures(cohort,cohort.map(w=>hit(w.id,7,7,false)),at(10));
 const words=cohort.slice(0,13).map((w,i)=>({...w,meaning:i===0?' ':'释义'}));
 const r=reinforcementSummary(cohort,failures,[],words,at(10));
 assert.equal(r.pending,14);assert.equal(r.ready,12);assert.equal(r.needsMeaning,1);assert.equal(r.missing,1);assert.equal(r.batch.length,10);assert.ok(r.batch.every(id=>id!=='w0'&&id!=='w13'));
});
test('latest interval retest may reopen previously successful word',()=>{
 const cohort=[member('a')],failures=retentionFailures(cohort,[hit('a',7,7,false)],at(20));
 const r=reinforcementSummary(cohort,failures,[{wordId:'a',at:at(8),correct:true},{wordId:'a',at:at(10),correct:false},{wordId:'a',at:at(21),correct:true}],[{id:'a',text:'a',meaning:'一'}],at(20));
 assert.equal(r.items[0].status,'retested-miss');assert.equal(r.pending,1);
});

test('daily reinforcement skips words awaiting interval or already reviewed today, while retaining risk',()=>{
 const cohort=Array.from({length:15},(_,i)=>member('w'+String(i).padStart(2,'0'))),now=at(15);
 const failures=retentionFailures(cohort,cohort.map((w,i)=>hit(w.id,i===0?14:7,i===0?14.5:7,false)),now);
 const words=cohort.map(w=>({...w,meaning:'释义'})),reviewed=cohort.slice(1,4).map(w=>({wordId:w.id,at:at(14.8)}));
 const r=reinforcementSummary(cohort,failures,[],words,now,reviewed);
 assert.equal(r.pending,15);assert.equal(r.ready,15);assert.equal(r.waitingInterval,1);assert.equal(r.reviewedToday,3);assert.equal(r.eligible,11);assert.equal(r.batch.length,10);
 assert.deepEqual(r.batch,cohort.slice(4,14).map(w=>w.id));
 const next=reinforcementSummary(cohort,failures,[],words,at(16),reviewed);assert.equal(next.eligible,15);assert.equal(next.batch[0],'w04');
});

test('rolling review cooldown crosses Beijing midnight and unlocks exactly at 24 hours',()=>{
 const cohort=[member('a')],failures=retentionFailures(cohort,[hit('a',7,7,false)],at(12));
 const words=[{id:'a',text:'a',meaning:'一'}],review={wordId:'a',at:at(10.65)};
 const before=reinforcementSummary(cohort,failures,[],words,at(10.8),[review]);
 assert.equal(before.reviewCooldown,1);assert.equal(before.reviewedToday,0);assert.deepEqual(before.batch,[]);
 assert.equal(before.nextBatchAt,at(11.65).toISOString());
 const exact=reinforcementSummary(cohort,failures,[],words,at(11.65),[review]);
 assert.deepEqual(exact.batch,['a']);assert.equal(exact.nextBatchAt,null);
});
test('rotation prefers unreviewed words and then oldest actual review over repeated priority',()=>{
 const cohort=[member('a'),member('b'),member('c'),member('d')],now=at(20);
 const failures=retentionFailures(cohort,[hit('a',7,7,false),hit('a',14,14,false),hit('b',7,7,false),hit('c',7,7,false),hit('d',7,8,false)],now);
 const words=cohort.map(w=>({...w,meaning:'释义'}));
 const r=reinforcementSummary(cohort,failures,[],words,now,[{wordId:'a',at:at(18)},{wordId:'b',at:at(16)},{wordId:'d',at:at(21)}]);
 assert.deepEqual(r.batch,['c','d','b','a']);
});

test('global scope merges only observed failures, taking latest miss across plans',()=>{
 const groups=[[{wordId:'a',days:[7],lastMiss:at(8)},{wordId:'b',days:[14],lastMiss:at(16)}],[{wordId:'a',days:[7,30],lastMiss:at(32)}]];
 const merged=mergeRetentionFailures(groups);
 assert.deepEqual(merged,[{wordId:'a',days:[7,30],lastMiss:at(32)},{wordId:'b',days:[14],lastMiss:at(16)}]);
 const words=[{id:'a',text:'a',meaning:'甲'},{id:'b',text:'b',meaning:'乙'}];
 const r=reinforcementSummary([member('a'),member('b')],merged,[{wordId:'a',at:at(9),correct:true}],words,at(32.5));
 assert.equal(r.failed,2);assert.equal(r.waitingInterval,1);assert.equal(r.pending,2);assert.deepEqual(r.batch,['b']);
 assert.deepEqual(mergeRetentionFailures([]),[]);
});

test('joint review sources stay disjoint and respect candidate bounds',()=>{
 const risk=Array.from({length:12},(_,i)=>'r'+i),ordinary=['r11','r0','a','a','b'];
 assert.deepEqual(jointReviewCandidates(risk,ordinary),{reinforcement:risk.slice(0,10),regular:['a','b']});
});

test('daily review suggestion counts actual work and preserves over-goal totals',()=>{
 assert.deepEqual(dailyJointReviewBudget(0),{goal:20,processed:0,left:20});
 assert.deepEqual(dailyJointReviewBudget(17),{goal:20,processed:17,left:3});
 assert.deepEqual(dailyJointReviewBudget(20),{goal:20,processed:20,left:0});
 assert.deepEqual(dailyJointReviewBudget(28),{goal:20,processed:28,left:0});
});

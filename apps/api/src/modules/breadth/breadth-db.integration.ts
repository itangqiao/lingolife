// Synthetic fixtures only; never use a learner database. Run after migrate deploy.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import 'reflect-metadata';
import type {Prisma} from '@prisma/client';
import { AppController, Database } from '../../routes';
import { verifyBreadthHttp } from './breadth-http.integration';
import { planSpoken } from '../vocabulary/imports/oanc-spoken-import';
import { parseOancWritten, importOancBanks, oancSource } from '../vocabulary/imports/oanc-frequency-import';
import { planCollocations, importCorpusCollocations } from '../collocations/oanc-collocation-import';
import { applyDictionary, selectDictionaryEntries } from '../vocabulary/imports/ecdict-import';
import { applyKnownWords, previewKnownWords } from '../vocabulary/imports/known-word-import';
import { recordBreadthDecision, readBreadthStatus } from './breadth-learning';
import { readFrequencyQueue } from '../vocabulary/imports/frequency-queue';
import { captureVocabularySnapshot, readVocabularyMilestones, tokenize } from '../vocabulary/words/vocabulary-milestones';
import { expansionQueue, confirmExpansion, deferExpansion } from './breadth-expansion';
import {readRecognitionRounds,saveRecognitionRound} from '../collocations/collocation-recognition';
import {collocationReviewQueue} from '../collocations/collocation-srs';
import { readBreadthGaps } from './breadth-gaps';
import { readBreadthPool } from './breadth-pool';
import { readVocabularyTransfer } from '../vocabulary/words/vocabulary-transfer-report';
import { readWordLifecycle } from '../vocabulary/words/word-lifecycle';
import { readWordProfile } from '../vocabulary/words/word-profile';
import {readPersonalCorpus} from '../corpus/personal-corpus';
import {readQueueEvidence} from '../reading/plans/reading-queue-evidence';
import {readReadingPlans,saveReadingPlan,archiveReadingPlan,reportReadingPlan} from '../reading/reading-plans';
import {readReadingPlanRetention,readGlobalReadingReinforcement} from '../reading/plans/reading-plan-retention';
import {readJointLearningProgress} from '../progress/joint-learning-progress';
import {readServerJointPlan,mutateServerJointPlan,readStoredJointPlanProgress,listJointPlanArchive,readJointPlanComparison} from '../progress/joint-plan-store';
import {readLearningTrend} from '../progress/learning-trend';
import {verifyLearningTrendTimeZones} from '../progress/learning-trend-db.integration';
import {readStrategyObservations,saveStrategyObservation,freezeStrategyObservation,readStrategyRepeatEvidence,readDailyStrategyObservations,saveStrategyExecution} from '../progress/strategy-observation';
import {readBreadthRetention} from './breadth-retention-observation';
import {syncActiveSamples} from './vocabulary-active-timing';
import { readDailyBreadthSchedule } from './breadth-schedule';
import { saveGapBatch } from './breadth-gap-batch';
import { readReadingRadar, saveReadingRadar, fillRadarMeaning } from '../reading/reading-radar';
import { captureReadingLookup } from '../reading/reading-auto-capture';
import { readBreadthFill, applyBreadthFill } from './breadth-fill';
import {readReadingCatalog,startReadingLab,resumeReadingLab,lookupReadingLab,finishReadingLab,readReadingGrowth} from '../reading/materials/reading-lab';
import {readReadingSenseRecognition,saveReadingSenseRecognition} from '../reading/assessment/reading-sense-recognition';
import {personalSenseDiagnostics} from '../vocabulary/senses/personal-sense-diagnostics';
import {longPassages} from '../reading/materials/reading-lab-content';
import {isLocationQuestion} from '../reading/assessment/reading-scan-timing';
const keys=['zzbreadthfixturealpha','zzbreadthfixturebeta','zzbreadthfixturegamma','zzbreadthfixturedelta'];
const [alpha,beta,gamma,delta]=keys;
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
async function verifyJointPlanBoundaries(db:Database){
 // Local 23:30 plan. Its end is inclusive, except the next learning day always wins.
 const since='2040-01-01T15:30:00.000Z',now=new Date('2040-01-02T02:00:00.000Z');
 const ids=[randomUUID(),randomUUID(),randomUUID(),randomUUID()];
 const snapshot={version:1,since,total:5,sprintMinutes:0,sprintTarget:0,ids,reinforcement:0,secondsPerWord:30};
 await db.word.createMany({data:ids.map(id=>({id,text:id,normalized:id}))});
 try{
  const attempts=[
   {wordId:ids[0],at:since,correct:false},
   {wordId:ids[0],at:'2040-01-01T15:30:00.001Z',correct:true},
   {wordId:ids[1],at:'2040-01-01T15:45:00.000Z',correct:true},
   {wordId:ids[2],at:'2040-01-01T15:45:00.001Z',correct:false},
   {wordId:ids[3],at:'2040-01-01T16:00:00.000Z',correct:false}
  ];
  await db.practiceAttempt.createMany({data:attempts.map(({wordId,at,correct})=>({id:randomUUID(),wordId,createdAt:new Date(at),kind:'review',correct}))});
  for(const [until,count] of [['2040-01-01T15:45:00.000Z',2],['2040-01-01T17:00:00.000Z',3]] as const){
   await db.jointLearningPlanArchive.create({data:{since,until,snapshot}});
   try{
    for(const zone of ['UTC','Asia/Shanghai']){
     const url=new URL(process.env.DATABASE_URL!);
     url.searchParams.set('connection_limit','1');
     const client=new Database({datasourceUrl:url.toString()});
     try{
      await client.$queryRaw`SELECT set_config('TimeZone',${zone},false)`;
      const [actual]=await client.$queryRaw<{zone:string}[]>`SELECT current_setting('TimeZone') AS zone`;
      assert.equal(actual.zone,zone);
      const live=await readJointLearningProgress(client,since,JSON.stringify(ids),now,until,true);
      assert.deepEqual(live.reviews.map(r=>[r.wordId,r.correct]),attempts.slice(1,1+count).map(r=>[r.wordId,r.correct]));
      const archive=(await readJointPlanComparison(client,now)).groups.find(g=>g.kind==='review')!;
      assert.equal(archive.reviewed,live.reviews.length,zone+' reviewed through '+until);
      assert.equal(archive.correct,live.reviews.filter(r=>r.correct).length,zone+' correct through '+until);
     }finally{await client.$disconnect()}
    }
   }finally{await db.jointLearningPlanArchive.delete({where:{since}})}
  }
 }finally{await db.word.deleteMany({where:{id:{in:ids}}})}
 console.log('Joint plan boundaries match live progress under UTC and Asia/Shanghai.');
}
async function verifyReadingAssessment(db:Database,knownWordId:string){
 assert.equal(await db.readingLabSession.count(),0,'Reading verification requires a fresh isolated history');
 const practice=longPassages.find(p=>p.id==='a2:long-library:v1')!,target=longPassages.find(p=>p.id==='b1:long-repair:v1')!;
 assert.ok(practice&&target);
 const initial=await readReadingCatalog(db,target.level,true);
 assert.equal('portfolios' in initial,false,'Assessment must not return portfolio hints');
 assert.equal('timePlanning' in initial,false,'Assessment must not return time planning hints');
 const item=initial.items.find(i=>i.id===target.id);
 assert.ok(item);assert.equal(item.title,'未开启测评材料');assert.equal('unknown' in item.coverage,false);
 // Ordinary practice is still available and prevents a later first-exposure claim.
 const queueCreatedAt=new Date(Date.now()-1000).toISOString();
 const ordinary=await startReadingLab(db,randomUUID(),practice.id,'full');
 const resumed=await resumeReadingLab(db,ordinary.id);assert.equal(resumed.session.id,ordinary.id);assert.equal(resumed.grade,null);assert.deepEqual(resumed.session.passage,ordinary.passage);
 assert.equal((await readQueueEvidence(db,{createdAt:queueCreatedAt,items:[{kind:'lab',id:practice.id}]})).items.length,0);
 await assert.rejects(()=>startReadingLab(db,randomUUID(),practice.id,'full',true),/已有开始记录/);
 const tracked=await db.word.upsert({where:{normalized:'every'},create:{text:'every',normalized:'every',meaning:'每个'},update:{}});
 await lookupReadingLab(db,ordinary.id,'every');await lookupReadingLab(db,ordinary.id,'every');
 const ordinaryInput={readingSeconds:1,answers:practice.questions.map(q=>q.correct)};
 const normal=await finishReadingLab(db,ordinary.id,ordinaryInput);
 const recoveredResult=await resumeReadingLab(db,ordinary.id);assert.equal(recoveredResult.grade?.correct,normal.correct);assert.equal(recoveredResult.grade?.session.id,ordinary.id);
 // Explicit reading sense recognition is a separate, immutable self-report.
 const learnedSense=await db.wordSense.create({data:{wordId:tracked.id,part:'det.',meaning:'每个',mastery:'PASSIVE',fingerprint:hash('reading-sense-fixture')}});
 const recognitionInput={term:'every',paragraph:1,senseId:learnedSense.id,senseFingerprint:learnedSense.fingerprint,result:'recognized'};
 const recognitionOptions=await readReadingSenseRecognition(db,ordinary.id,'every',1);
 assert.equal(recognitionOptions.context,practice.paragraphs[0]);assert.ok(recognitionOptions.items.some(s=>s.id===learnedSense.id));assert.equal(recognitionOptions.saved,null);
 await assert.rejects(()=>saveReadingSenseRecognition(db,ordinary.id,{...recognitionInput,term:'missingfixture'}),/未出现在/);
 await assert.rejects(()=>saveReadingSenseRecognition(db,ordinary.id,{...recognitionInput,senseFingerprint:'stale'}),/已变化/);
 const recognitionSaved=await Promise.all([saveReadingSenseRecognition(db,ordinary.id,recognitionInput),saveReadingSenseRecognition(db,ordinary.id,recognitionInput)]);
 assert.deepEqual(recognitionSaved[0],recognitionSaved[1]);
 assert.equal(await db.readingSenseRecognition.count({where:{sessionId:ordinary.id}}),1);
 assert.equal(recognitionSaved[0].context,practice.paragraphs[0]);
 assert.deepEqual((await readReadingSenseRecognition(db,ordinary.id,'every',1)).saved,recognitionSaved[0]);
 assert.deepEqual(await db.wordSense.findUniqueOrThrow({where:{id:learnedSense.id}}),learnedSense);
 assert.equal((await resumeReadingLab(db,ordinary.id)).grade?.correct,normal.correct);
 await assert.rejects(()=>saveReadingSenseRecognition(db,ordinary.id,{...recognitionInput,result:'reinforce'}),/已有不同自评/);
 const recognitionReport=(await personalSenseDiagnostics(db)).readingRecognition;
 assert.equal(recognitionReport.summary.observed,1);assert.equal(recognitionReport.summary.multiBody,0);assert.equal(recognitionReport.summary.accepted,1);
 assert.equal(recognitionReport.items[0]?.senseId,learnedSense.id);assert.equal(recognitionReport.items[0]?.bodies,1);
 assert.equal(recognitionReport.items[0]?.contexts[0]?.context,practice.paragraphs[0]);
 // Current word/sense version must match the stored snapshot; preserve the old history.
 await db.wordSense.update({where:{id:learnedSense.id},data:{fingerprint:hash('reading-sense-changed')}});
 assert.equal((await personalSenseDiagnostics(db)).readingRecognition.summary.observed,0);
 assert.equal(await db.readingSenseRecognition.count({where:{sessionId:ordinary.id}}),1);
 // Remove only the synthetic fixtures so existing later aggregate assertions stay unchanged.
 const historicalRecognition=(await readVocabularyMilestones(db)).readingSenseHistory;
 assert.equal(historicalRecognition.periods[0].versions,1);
 assert.equal(historicalRecognition.periods[0].pairs,1);
 assert.equal(historicalRecognition.periods[0].recognized,1);
 await db.readingSenseRecognition.deleteMany({where:{sessionId:ordinary.id}});
 await db.wordSense.delete({where:{id:learnedSense.id}});
 const linkedEncounter=await db.vocabularyEncounter.findUniqueOrThrow({where:{id:hash(JSON.stringify(['reading-lab',ordinary.id,tracked.id]))}});
 const eventAt=new Date(linkedEncounter.createdAt.getTime()+1),recallAt=new Date(linkedEncounter.createdAt.getTime()+2),outputAt=new Date(linkedEncounter.createdAt.getTime()+3);
 await db.wordBreadthDecision.create({data:{id:randomUUID(),wordId:tracked.id,action:'known',before:'NEW',after:'PASSIVE',createdAt:eventAt}});
 await db.practiceAttempt.create({data:{id:randomUUID(),wordId:tracked.id,kind:'review',correct:true,createdAt:recallAt}});
 await db.vocabularyEncounter.create({data:{id:randomUUID(),wordId:tracked.id,kind:'chat_used',createdAt:outputAt}});
 const queueEvidence=await readQueueEvidence(db,{createdAt:queueCreatedAt,items:[{kind:'lab',id:practice.id}]},new Date(Math.max(Date.now(),outputAt.getTime())));
 assert.equal(queueEvidence.vocabulary.linked,1);assert.equal(queueEvidence.vocabulary.promoted,1);assert.equal(queueEvidence.vocabulary.recalled,1);assert.equal(queueEvidence.vocabulary.expressed,1);
 assert.equal(queueEvidence.items[0]?.source,'lab');assert.equal(queueEvidence.items[0]?.correct,practice.questions.length);
 assert.equal(queueEvidence.items[0]?.tokens,ordinary.tokenCount);assert.equal(queueEvidence.items[0]?.strategy,'full');assert.equal(queueEvidence.items[0]?.lookupForms,1);assert.equal(queueEvidence.items[0]?.captureForms,0);
 const oldPlan={version:1,id:randomUUID(),createdAt:queueCreatedAt,budget:2000,minutes:null,rows:[{kind:'lab',id:practice.id,title:practice.title,level:practice.level,tokens:ordinary.tokenCount,coverage:95,added:1,selfReportedAt:null}]};
 await saveReadingPlan(db,{queue:oldPlan,legacy:true,expected:null});
 const restored=await readReadingPlans(db);assert.equal(restored.active?.queue.id,oldPlan.id);assert.equal(restored.active?.evidence[0]?.source,'lab');
 assert.equal((await saveReadingPlan(db,{queue:oldPlan,legacy:true,expected:null})).replayed,true);
 await assert.rejects(()=>saveReadingPlan(db,{queue:{...oldPlan,budget:3000},legacy:true,expected:null}),/已有不同数据/);
 const replacement={...oldPlan,id:randomUUID(),rows:[{kind:'document',id:'ci-queue-doc',title:'CI self report',level:null,tokens:100,coverage:95,added:1,selfReportedAt:null}]};
 await assert.rejects(()=>saveReadingPlan(db,{queue:replacement,legacy:false,expected:null}),/其他设备更新/);
 await saveReadingPlan(db,{queue:replacement,legacy:false,expected:{id:oldPlan.id,revision:0}});
 const history=await readReadingPlans(db);assert.equal(history.active?.queue.id,replacement.id);assert.equal(history.history[0].queue.id,oldPlan.id);assert.equal(history.history[0].evidence[0]?.source,'lab');assert.equal(history.history[0].evidence[0]?.tokens,ordinary.tokenCount);assert.equal(history.history[0].evidence[0]?.lookupForms,1);assert.equal(history.history[0].vocabulary?.expressed,1);
 assert.equal(history.history[0].retentionAvailable,true);
 const seven=new Date(eventAt.getTime()+7*86400000),eight=new Date(eventAt.getTime()+8*86400000);
 const retentionAt=new Date(eight.getTime()+2),breadthRetentionBefore=await readBreadthRetention(db,retentionAt);
 const coverageWord=await db.word.findUniqueOrThrow({where:{id:tracked.id},select:{mastery:true,meaning:true}});
 const coverageSchedule=await db.reviewSchedule.findUnique({where:{wordId:tracked.id}});
 // This fixture temporarily makes the promoted word an eligible ordinary review.
 await db.word.update({where:{id:tracked.id},data:{mastery:'PASSIVE',meaning:'每个'}});
 await db.reviewSchedule.deleteMany({where:{wordId:tracked.id}});
 try{
  const coverage=await readGlobalReadingReinforcement(db,retentionAt,[tracked.id]);
  assert.deepEqual(coverage.jointReview.regular,[tracked.id]);assert.equal(coverage.observationCandidates[0]?.id,tracked.id);assert.equal(coverage.observationCandidates[0]?.days,7);
 }finally{
  await db.word.update({where:{id:tracked.id},data:coverageWord});
  if(coverageSchedule)await db.reviewSchedule.create({data:coverageSchedule});
 }
 const lateIds=[randomUUID(),randomUUID()];
 await db.practiceAttempt.createMany({data:[{id:lateIds[0],wordId:tracked.id,kind:'review',correct:false,createdAt:seven},{id:lateIds[1],wordId:tracked.id,kind:'review',correct:true,createdAt:new Date(seven.getTime()+1)}]});
 try{
  const breadthRetentionAfter=await readBreadthRetention(db,retentionAt);
  assert.deepEqual(breadthRetentionAfter.rows.map(r=>r.days),[7,14,30]);
  assert.equal(breadthRetentionAfter.rows[0].tested,breadthRetentionBefore.rows[0].tested+1);
  assert.equal(breadthRetentionAfter.rows[0].missed,breadthRetentionBefore.rows[0].missed+1);
  assert.equal(breadthRetentionAfter.rows[0].correct,breadthRetentionBefore.rows[0].correct);
  for(const r of breadthRetentionAfter.rows){assert.equal(r.eligible,r.tested+r.awaiting+r.unobserved);assert.equal(r.cohort,r.eligible+r.notDue)}
  const retention=await readReadingPlanRetention(db,oldPlan.id,new Date(eight.getTime()+2));
  assert.ok(retention.available);assert.equal(retention.cohort,1);assert.equal(retention.rows[0].tested,1);assert.equal(retention.rows[0].rate,0);assert.equal(retention.rows[1].notDue,1);
  assert.equal(retention.reinforcement.failed,1);assert.equal(retention.reinforcement.pending,1);assert.deepEqual(retention.reinforcement.batch,[tracked.id]);
  const global=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2));assert.equal(global.scope.supported,1);assert.equal(global.scope.cohort,1);assert.equal(global.reinforcement.failed,1);assert.deepEqual(global.reinforcement.batch,[tracked.id]);
  // Known-word joint candidates exclude pending risk from the ordinary stream.
  assert.ok(!global.jointReview.regular.includes(tracked.id));assert.equal(new Set([...global.jointReview.regular,...global.jointReview.reinforcement]).size,global.jointReview.regular.length+global.jointReview.reinforcement.length);
  // Repeated review attempts count as one daily word, including practice outside the joint entry.
  const trendAt=new Date(eight.getTime()+2*86400000);
  const trendBefore=await readLearningTrend(db,trendAt);
  const budgetIds=[randomUUID(),randomUUID(),randomUUID()];
  await db.practiceAttempt.createMany({data:[{id:budgetIds[0],wordId:tracked.id,kind:'review',correct:false,createdAt:eight},{id:budgetIds[1],wordId:tracked.id,kind:'review',correct:true,createdAt:new Date(eight.getTime()+1)},{id:budgetIds[2],wordId:knownWordId,kind:'choice',correct:true,createdAt:eight}]});
  try{
   const trendAfter=await readLearningTrend(db,trendAt);
   assert.equal(trendAfter.rows.length,365);assert.deepEqual(trendAfter.periods.map(p=>p.days),[7,30,90,365]);assert.equal(trendAfter.periods[3].reviewed,trendBefore.periods[3].reviewed+1);assert.equal(trendAfter.periods[0].reviewed,trendBefore.periods[0].reviewed+1);assert.equal(trendAfter.periods[0].correct,trendBefore.periods[0].correct);
   const after=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2));
   assert.equal(after.reviewBudget.goal,global.reviewBudget.goal);assert.deepEqual(after.reviewBudget.policy,global.reviewBudget.policy);assert.equal(after.reviewBudget.processed,global.reviewBudget.processed+1);
   assert.equal(after.reviewBudget.left,Math.max(0,after.reviewBudget.goal-after.reviewBudget.processed));
   const timedSample={kind:'review',id:budgetIds[0],wordId:tracked.id,milliseconds:12000};
   assert.deepEqual(await syncActiveSamples(db,[timedSample]),{saved:1,existing:0,unmatched:0,conflicting:0});
   assert.deepEqual(await syncActiveSamples(db,[timedSample]),{saved:0,existing:1,unmatched:0,conflicting:0});
   assert.equal((await syncActiveSamples(db,[{...timedSample,milliseconds:24000}])).conflicting,1);
   assert.equal((await syncActiveSamples(db,[{...timedSample,id:budgetIds[2],wordId:knownWordId}])).unmatched,1);
   await assert.rejects(()=>syncActiveSamples(db,[{...timedSample,milliseconds:0}]),/无效计时样本/);
   const timedPace=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2));
   assert.equal(timedPace.reviewPace.samples,after.reviewPace.samples+1);
   assert.equal(timedPace.reviewPace.minutes,Math.round((after.reviewPace.minutes+0.2)*10)/10);
   const timedTrend=await readLearningTrend(db,trendAt);
   assert.equal(timedTrend.periods[0].timing.review.timed,trendAfter.periods[0].timing.review.timed+1);
   assert.equal(timedTrend.periods[0].timing.review.milliseconds,trendAfter.periods[0].timing.review.milliseconds+12000);
   assert.equal(timedTrend.periods[0].timing.review.successes,trendAfter.periods[0].timing.review.successes);
   assert.equal(timedTrend.periods[0].timing.review.events,trendBefore.periods[0].timing.review.events+2);
   assert.equal(timedTrend.periods[3].timing.review.milliseconds,trendAfter.periods[3].timing.review.milliseconds+12000);
   const weeklyTrend=await readLearningTrend(db,trendAt,14);assert.equal(weeklyTrend.rows.length,14);assert.deepEqual(weeklyTrend.weeks,timedTrend.weeks);assert.equal(weeklyTrend.weeks.recent.reviewed,timedTrend.periods[0].reviewed);
   const jointProgress=await readJointLearningProgress(db,new Date(eight.getTime()-1).toISOString(),JSON.stringify([tracked.id,knownWordId]),new Date(eight.getTime()+2));
   assert.equal(jointProgress.reviews.length,1);assert.equal(jointProgress.reviews[0].id,budgetIds[0]);assert.equal(jointProgress.reviews[0].correct,false);assert.equal(jointProgress.reviews[0].activeMillis,12000);
   const archivedProgress=await readJointLearningProgress(db,new Date(eight.getTime()-2).toISOString(),JSON.stringify([tracked.id]),new Date(eight.getTime()+2),new Date(eight.getTime()-1).toISOString());
   assert.equal(archivedProgress.closed,true);assert.equal(archivedProgress.reviews.length,0);assert.equal(archivedProgress.asOf,new Date(eight.getTime()-1).toISOString());
   await assert.rejects(()=>readJointLearningProgress(db,eight.toISOString(),JSON.stringify([tracked.id]),new Date(eight.getTime()+2),eight.toISOString()),/无效计划截止时间/);
   await assert.rejects(()=>readJointLearningProgress(db,eight.toISOString(),JSON.stringify([tracked.id,tracked.id]),new Date(eight.getTime()+2)),/无效复习范围/);
   assert.ok(!after.jointReview.reinforcement.includes(tracked.id));assert.ok(!after.jointReview.regular.includes(tracked.id));assert.ok(!after.observationCandidates.some(w=>w.id===tracked.id));
   const restricted=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2),[tracked.id,knownWordId]);assert.ok([...restricted.jointReview.reinforcement,...restricted.jointReview.regular].every(id=>id===knownWordId));
   const emptyScope=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2),[]);assert.deepEqual(emptyScope.jointReview,{reinforcement:[],regular:[]});
  }finally{await db.practiceAttempt.deleteMany({where:{id:{in:budgetIds}}})}
  const frozen=await db.readingQueuePlan.findUniqueOrThrow({where:{id:oldPlan.id}}),duplicateId=randomUUID();
  assert.ok(frozen.archivedAt&&frozen.archivedEvidence);
  await db.readingQueuePlan.create({data:{id:duplicateId,createdAt:frozen.createdAt,archivedAt:frozen.archivedAt,snapshot:{...oldPlan,id:duplicateId},archivedEvidence:frozen.archivedEvidence as Prisma.InputJsonValue}});
  try{
   const merged=await readGlobalReadingReinforcement(db,new Date(eight.getTime()+2));
   assert.equal(merged.scope.supported,2);assert.equal(merged.scope.cohort,1);assert.equal(merged.reinforcement.failed,1);
   assert.deepEqual(merged.reinforcement.batch,[tracked.id]);
  }finally{await db.readingQueuePlan.delete({where:{id:duplicateId}})}

  const rolling=await readReadingPlanRetention(db,oldPlan.id,eight);assert.ok(rolling.available);assert.equal(rolling.reinforcement.eligible,0);assert.equal(rolling.reinforcement.nextBatchAt,new Date(eight.getTime()+1).toISOString());
  const early=await readReadingPlanRetention(db,oldPlan.id,new Date(seven.getTime()+2));assert.ok(early.available);assert.equal(early.reinforcement.waitingInterval,1);assert.deepEqual(early.reinforcement.batch,[]);
  const missId=randomUUID();await db.practiceAttempt.create({data:{id:missId,wordId:tracked.id,kind:'review',correct:false,createdAt:eight}});
  try{const cooled=await readReadingPlanRetention(db,oldPlan.id,new Date(eight.getTime()+1));assert.ok(cooled.available);assert.equal(cooled.reinforcement.pending,1);assert.equal(cooled.reinforcement.reviewedToday,1);assert.deepEqual(cooled.reinforcement.batch,[])}finally{await db.practiceAttempt.delete({where:{id:missId}})}
  const laterId=randomUUID();await db.practiceAttempt.create({data:{id:laterId,wordId:tracked.id,kind:'review',correct:true,createdAt:eight}});
  try{const retested=await readReadingPlanRetention(db,oldPlan.id,new Date(eight.getTime()+1));assert.ok(retested.available);assert.equal(retested.reinforcement.confirmed,1);assert.equal(retested.reinforcement.pending,0);assert.equal(retested.rows[0].rate,0)}finally{await db.practiceAttempt.delete({where:{id:laterId}})}
  assert.equal((await readReadingPlans(db)).history[0].vocabulary?.expressed,1);
 }finally{await db.practiceAttempt.deleteMany({where:{id:{in:lateIds}}})}
 await reportReadingPlan(db,replacement.id,{revision:0,kind:'document',id:'ci-queue-doc',done:true});
 await assert.rejects(()=>archiveReadingPlan(db,replacement.id,{revision:0}),/其他设备更新/);
 await archiveReadingPlan(db,replacement.id,{revision:1});
 const archived=await readReadingPlans(db);assert.equal(archived.active,null);assert.equal(archived.total,2);assert.ok(archived.history.find(h=>h.queue.id===replacement.id)?.queue.rows[0].selfReportedAt);
 assert.equal((await saveReadingPlan(db,{queue:oldPlan,legacy:true,expected:null})).replayed,true);
 assert.equal((await readReadingPlans(db)).active,null);
 assert.equal((await readQueueEvidence(db,{createdAt:new Date().toISOString(),items:[{kind:'lab',id:practice.id}]})).items.length,0);
 assert.equal(normal.correct,practice.questions.length);assert.deepEqual(normal.session.lookups,['every']);assert.equal(normal.scan,null);
 // Competing first starts must serialize; the losing request may not create a session.
 const starts=await Promise.allSettled([startReadingLab(db,randomUUID(),target.id,'scan',true),startReadingLab(db,randomUUID(),target.id,'scan',true)]);
 const winner=starts.find(x=>x.status==='fulfilled'),loser=starts.find(x=>x.status==='rejected');
 assert.ok(winner&&winner.status==='fulfilled');assert.ok(loser&&loser.status==='rejected');assert.match(String(loser.reason),/已有开始记录/);
 const first=winner.value;assert.equal(first.assessment,true);await assert.rejects(()=>resumeReadingLab(db,first.id),/独立首次测评/);assert.equal(first.passage.questions.some(q=>'correct' in q||'quote' in q||'explanation' in q),false);
 assert.equal(await db.readingLabSession.count({where:{passageId:target.id}}),1);
 const saved=await db.readingLabSession.findUniqueOrThrow({where:{id:first.id}});
 assert.equal(saved.vocabularyMethod,'lexical-v1');assert.ok(saved.knownFormsAtStart!==null&&saved.headwordsAtStart!==null);
 // A lost HTTP response must be recoverable by the original UUID, with its original vocabulary snapshot.
 const word=await db.word.findUniqueOrThrow({where:{id:knownWordId}});
 await db.word.update({where:{id:word.id},data:{mastery:word.mastery==='NEW'?'PASSIVE':'NEW'}});
 try{
  const retry=await startReadingLab(db,first.id,target.id,'scan',true);
  assert.equal(retry.id,first.id);assert.equal(retry.startedAt.getTime(),first.startedAt.getTime());
  const recovered=await db.readingLabSession.findUniqueOrThrow({where:{id:first.id}});
  assert.deepEqual([recovered.knownFormsAtStart,recovered.headwordsAtStart,recovered.exactKnown],[saved.knownFormsAtStart,saved.headwordsAtStart,saved.exactKnown]);
 }finally{await db.word.update({where:{id:word.id},data:{mastery:word.mastery}})}
 assert.ok(!(await readReadingCatalog(db,target.level,true)).items.some(i=>i.id===target.id));
 const practiceCatalog=await readReadingCatalog(db,'all');
 assert.ok(practiceCatalog.items.some(i=>i.id===target.id));
 assert.ok('portfolios' in practiceCatalog&&practiceCatalog.portfolios?.length===12);
 assert.ok(practiceCatalog.portfolios.every(p=>p.tokens<=p.budget&&p.rows.length<=6));
 assert.ok('timePlanning' in practiceCatalog&&practiceCatalog.timePlanning?.plans.length===16);
 assert.equal(practiceCatalog.timePlanning.pace.source,'fallback');
 assert.ok(practiceCatalog.timePlanning.plans.every(p=>p.tokens<=p.budget&&p.estimatedReadingSeconds+p.reservedSeconds<=p.minutes*60));
 const encounters=await db.vocabularyEncounter.count();
 await assert.rejects(()=>lookupReadingLab(db,first.id,'when',true),/关闭站内查词/);
 assert.equal(await db.vocabularyEncounter.count(),encounters);
 const answers=target.questions.map(q=>q.correct),count=target.questions.filter(q=>isLocationQuestion(q.focus)).length;
 assert.ok(count>0);
 const scanMillis=Array.from({length:count},()=>100),input={readingSeconds:Math.max(1,Math.ceil(count/10)),answers,scanMillis};
 await assert.rejects(()=>finishReadingLab(db,first.id,{...input,scanMillis:[]}),/计时/);
 assert.equal((await db.readingLabSession.findUniqueOrThrow({where:{id:first.id}})).finishedAt,null);
 const finished=await finishReadingLab(db,first.id,input);
 assert.equal(finished.correct,answers.length);assert.equal(finished.scan?.correct,count);assert.equal(finished.scan?.meanSeconds,.1);
 assert.deepEqual(finished.session.scanMillis,scanMillis);assert.deepEqual(finished.session.lookups,[]);
 const replay=await finishReadingLab(db,first.id,input);
 assert.equal(replay.session.finishedAt?.getTime(),finished.session.finishedAt?.getTime());
 await assert.rejects(()=>finishReadingLab(db,first.id,{...input,scanMillis:scanMillis.map(n=>n+1)}),/已提交/);
 await assert.rejects(()=>startReadingLab(db,first.id,target.id,'scan',true),/标识已使用/);
 const growth=await readReadingGrowth(db),scan=growth.scanRows.find(x=>x.id===first.id),assessment=growth.assessmentRows.find(x=>x.id===first.id);
 assert.equal(scan?.total,count);assert.equal(assessment?.wpm,null);assert.equal(assessment?.knownFormsAtStart,saved.knownFormsAtStart);
 assert.equal(growth.recent.find(x=>x.id===first.id)?.seconds,null);
 assert.equal(growth.trend.find(x=>x.level===target.level)?.wpm,null);
 assert.equal(growth.levels.find(x=>x.level===target.level)?.wpm,null);
 assert.equal(growth.transferRows.find(x=>x.id===first.id)?.wpm,null);
 assert.ok((growth.recent.find(x=>x.id===ordinary.id)?.wpm??0)>0);
 assert.ok((growth.levels.find(x=>x.level===practice.level)?.wpm??0)>0);
 console.log('Verified reading assessment first-start concurrency, UUID replay, hidden answers, snapshot preservation, lookup rejection, scan timing and growth on isolated PostgreSQL.');
}
async function verifyRecallPool(db:Database,wordId:string){
 const old=await db.word.findUniqueOrThrow({where:{id:wordId}});
 assert.equal(await db.practiceAttempt.count({where:{wordId}}),0);
 const now=new Date(),day=86400000;
 // Actual elapsed time: same Beijing day for an immediate retry, then a later successful recall.
 const first=new Date(now.getTime()-9*day);first.setUTCHours(1,0,0,0);
 const later=new Date(first.getTime()+8*day);
 await db.word.update({where:{id:wordId},data:{mastery:'PASSIVE'}});
 try{
  await db.practiceAttempt.createMany({data:[
   {id:randomUUID(),wordId,kind:'review',correct:false,createdAt:first},
   {id:randomUUID(),wordId,kind:'review',correct:true,createdAt:new Date(first.getTime()+60000)},
   {id:randomUUID(),wordId,kind:'review',correct:true,createdAt:later}
  ]});
  const pool=await readBreadthPool(db,{filter:'delayedRecall'},now),row=pool.items.find(x=>x.id===wordId);
  assert.ok(row);assert.equal(row.recall.days,2);assert.equal(row.recall.missedDays,1);assert.equal(row.recall.delayedSuccesses,1);assert.equal(row.recall.latestCorrect,true);
  assert.ok(!pool.recommendedIds.includes(wordId));assert.ok(!pool.readingRecommendation.ids.includes(wordId));
  assert.equal((await db.word.findUniqueOrThrow({where:{id:wordId}})).mastery,'PASSIVE');
 }finally{await db.word.update({where:{id:wordId},data:{mastery:old.mastery}})}
 console.log('Verified persisted review attempts, same-day deduplication, delayed recall and mastered-word batch exclusion.');
}
// Synthetic rows, a fixed instant, and a private single-connection pool per zone.
// No global/session changes on the shared verification client.
async function verifyRetentionTimeZones(db:Database){
 const planId=randomUUID(),miss=randomUUID(),today=randomUUID(),later=randomUUID();
 const ids=[miss,today,later],promotion=new Date('2026-12-04T01:00:00.000Z');
 const seven=new Date('2026-12-11T01:00:00.000Z'),now=new Date('2026-12-12T01:00:00.002Z');
 const cohort=[{id:miss,text:'miss',promotionAt:promotion.toISOString()}];
 await db.$transaction([
  db.word.createMany({data:ids.map(id=>({id,text:id,normalized:id,meaning:'fixture',mastery:'PASSIVE' as const}))}),
  db.readingQueuePlan.create({data:{id:planId,createdAt:promotion,archivedAt:new Date(+promotion+1000),snapshot:{},archivedEvidence:{vocabulary:{promoted:1,cohort}}}}),
  db.wordBreadthDecision.create({data:{id:randomUUID(),wordId:miss,action:'known',before:'NEW',after:'PASSIVE',createdAt:promotion}}),
  db.practiceAttempt.createMany({data:[
   {id:randomUUID(),wordId:miss,kind:'review',correct:false,createdAt:seven},
   {id:randomUUID(),wordId:miss,kind:'review',correct:true,createdAt:new Date(+seven+1)},
   {id:randomUUID(),wordId:today,kind:'review',correct:true,createdAt:new Date('2026-12-11T17:00:00Z')}
  ]}),
  db.reviewSchedule.create({data:{wordId:later,dueAt:new Date(+now+4*3600000)}})
 ]);
 try{
  for(const zone of ['UTC','Asia/Shanghai']){
   const url=new URL(process.env.DATABASE_URL!);
   url.searchParams.set('connection_limit','1');
   const client=new Database({datasourceUrl:url.toString()});
   try{
    await client.$queryRaw`SELECT set_config('TimeZone',${zone},false)`;
    const before=await readBreadthRetention(client,new Date(+seven-1));
    assert.equal(before.rows[0].eligible,0,zone);
    const breadth=await readBreadthRetention(client,now);
    assert.equal(breadth.rows[0].missed,1,zone);
    const plan=await readReadingPlanRetention(client,planId,now);
    assert.ok(plan.available);
    assert.equal(plan.rows[0].tested,1,zone);
    assert.equal(plan.rows[0].missed,1,zone);
    assert.deepEqual(plan.reinforcement.batch,[miss],zone);
    const global=await readGlobalReadingReinforcement(client,now,ids);
    assert.deepEqual(global.jointReview.reinforcement,[miss],zone);
    assert.deepEqual(global.jointReview.regular,[],zone);
    assert.equal(global.reviewBudget.date,'2026-12-12',zone);
    assert.equal(global.reviewBudget.processed,1,zone);
    const [actual]=await client.$queryRaw<{zone:string}[]>`SELECT current_setting('TimeZone') AS zone`;
    assert.equal(actual.zone,zone);
   }finally{await client.$disconnect()}
  }
 }finally{
  await db.$transaction([
   db.practiceAttempt.deleteMany({where:{wordId:{in:ids}}}),
   db.reviewSchedule.deleteMany({where:{wordId:later}}),
   db.wordBreadthDecision.deleteMany({where:{wordId:miss}}),
   db.readingQueuePlan.delete({where:{id:planId}}),
   db.word.deleteMany({where:{id:{in:ids}}})
  ]);
 }
 console.log('Verified retention windows, first miss, daily budget and review queue under UTC and Asia/Shanghai PostgreSQL sessions.');
}
async function verify(){
 if(process.env.BREADTH_DB_VERIFY!=='1')throw Error('Use an isolated, freshly migrated test database and explicitly set BREADTH_DB_VERIFY=1.');
 const db=new Database();
 try{
  assert.equal(await db.word.count({where:{normalized:{in:keys}}}),0,'Fixture already exists; use a fresh isolated database');
  assert.equal(await db.wordBreadthDecision.count(),0,'Breadth verification requires a fresh learning history');
  assert.equal(await db.knownVocabularyImport.count(),0,'Breadth verification requires a fresh import history');
  await verifyBreadthHttp();
  await verifyRetentionTimeZones(db);
  await verifyLearningTrendTimeZones(db);
  // The production parser accepts a reduced explicit limit for fixture tests.
  const writtenCsv=['lemma,pos,count,per_million,genres_present,n_magazine,n_academic,n_travel,n_government,n_fiction,n_letters',
    // Real-source aggregate reproduced with synthetic words: JS sums to 22216.850000000002.
    [alpha,'NOUN',17,1.29,1,17,0,0,0,0,0].join(','),
    [alpha,'PREP',10,22214.79,1,10,0,0,0,0,0].join(','),
    [alpha,'VERB',3,0.77,1,3,0,0,0,0,0].join(','),
    [beta,'NOUN',25,6.25,1,25,0,0,0,0,0].join(','),
    [gamma,'NOUN',10,2.5,1,10,0,0,0,0,0].join(',')
  ].join('\n');
  const parsed=parseOancWritten(writtenCsv,3),sha=hash(writtenCsv);
  const written={snapshot:{...oancSource,id:'oanc-written-v1-'+sha,sourceSha256:sha,sourceRows:parsed.sourceRows},ranked:parsed.ranked,banks:[{name:'CI synthetic written '+sha,words:parsed.ranked.map(r=>r.lexemeKey)}]};
  const first=await importOancBanks(db,written),second=await importOancBanks(db,written);
  assert.equal(first.createdWords,3);assert.equal(second.createdWords,0);assert.equal(second.addedLinks,0);
  assert.equal(await db.lexemeFrequency.count({where:{snapshotId:first.snapshotId}}),3);
  const writtenKey={snapshotId_lexemeKey:{snapshotId:first.snapshotId,lexemeKey:alpha}};
  const persisted=await db.lexemeFrequency.findUniqueOrThrow({where:writtenKey});
  assert.equal(parsed.ranked[0].perMillion,22216.850000000002);
  assert.ok(Math.abs(persisted.perMillion-22216.85)<1e-8);
  await db.lexemeFrequency.update({where:writtenKey,data:{perMillion:22216.86}});
  await assert.rejects(()=>importOancBanks(db,written),/Frequency snapshot mismatch/);
  await db.lexemeFrequency.update({where:writtenKey,data:{perMillion:persisted.perMillion}});
  const spoken=planSpoken(Buffer.from('word,count,per_million\n'+beta+',20,5\n'+alpha+',10,2.5\n'+delta+',5,1.25\n'));
  const spokenResult=await importOancBanks(db,spoken);
  assert.equal(spokenResult.createdWords,1);
  assert.notEqual(spokenResult.snapshotId,first.snapshotId);
  assert.equal(await db.word.count({where:{normalized:{in:keys}}}),4);
  assert.deepEqual((await readFrequencyQueue(db,{snapshotId:first.snapshotId,mode:'all'})).rows.map(r=>r.lexemeKey),[alpha,beta,gamma]);
  assert.deepEqual((await readFrequencyQueue(db,{snapshotId:spokenResult.snapshotId,mode:'all'})).rows.map(r=>r.lexemeKey),[beta,alpha,delta]);
  await db.word.update({where:{normalized:alpha},data:{meaning:'手工释义',part:'手工词性',phonetic:'manual',mastery:'ACTIVE'}});
  const csv='word,phonetic,definition,translation,pos,exchange\n'+keys.map(k=>k+',fixture,fixture,n. 测试释义,n:100,').join('\n');
  const entries=selectDictionaryEntries(csv,new Set(keys)).entries;
  assert.equal(entries.length,4);
  const dictionary=await applyDictionary(db,hash(csv),entries);
  assert.equal(dictionary.meaning,3);assert.equal(dictionary.phonetic,3);assert.equal(dictionary.part,3);
  const original=await db.word.findUniqueOrThrow({where:{normalized:alpha}});
  assert.deepEqual([original.meaning,original.part,original.phonetic,original.mastery],['手工释义','手工词性','manual','ACTIVE']);
  const repeated=await applyDictionary(db,hash(csv),entries);
  assert.deepEqual([repeated.meaning,repeated.phonetic,repeated.part],[0,0,0]);
  const corpus=planCollocations(Buffer.from(JSON.stringify({meta:{source:'Open American National Corpus (OANC), https://anc.org/data/oanc/',min_joint_count:3,min_head_frequency:25,tokens_counted:1000,measure:'logDice'},entries:{[alpha]:{NOUN:{freq:30,verb:[[beta,5,8]]}}}})));
  const imported=await importCorpusCollocations(db,corpus);
  assert.equal(imported.pairs,1);assert.equal((await importCorpusCollocations(db,corpus)).groups,1);
  assert.equal(await db.lexemeCorpusCollocation.count({where:{snapshotId:imported.snapshotId}}),1);
  const mapGrowth=await readVocabularyMilestones(db);const writtenMap=mapGrowth.maps.find(m=>m.snapshotId===first.snapshotId);assert.ok(writtenMap);assert.equal(writtenMap.ranked,3);assert.equal(writtenMap.bands[0].known,1);assert.equal(writtenMap.bands[0].ready,2);assert.equal(writtenMap.bands[0].unranked,997);assert.equal(writtenMap.recommendedBand,1);
  const poolBefore=await readBreadthPool(db);assert.ok(poolBefore.recommendedIds.length>=2);assert.ok(!poolBefore.recommendedIds.includes(original.id));
  const readingFixtureWord=await db.word.findUniqueOrThrow({where:{normalized:gamma}}),encounterId=randomUUID();
  await db.vocabularyEncounter.create({data:{id:encounterId,wordId:readingFixtureWord.id,kind:'reading_lookup'}});
  const poolAfter=await readBreadthPool(db,{filter:'reading'});assert.equal(poolAfter.items.find(x=>x.id===readingFixtureWord.id)?.lookups,1);assert.equal(poolAfter.recommendedIds[0],readingFixtureWord.id);
  await db.vocabularyEncounter.delete({where:{id:encounterId}});
  // Use an explicit shared observation time so clock/rounding differences cannot exclude the last inserted document.
  const sampleAt=new Date(Date.now()-60000),sampleNow=new Date(sampleAt.getTime()+60000);
  const sample1=await db.readingDocument.create({data:{name:'CI sample 1',text:gamma+' '+gamma+' '+beta,updatedAt:sampleAt}}),sample2=await db.readingDocument.create({data:{name:'CI sample 2',text:gamma+' '+alpha,updatedAt:sampleAt}}),sampleDuplicate=await db.readingDocument.create({data:{name:'CI duplicate',text:sample1.text,updatedAt:sampleAt}});
  const cross=await readBreadthPool(db,{filter:'crossReading'},sampleNow);const matched=cross.items.find(w=>w.id===readingFixtureWord.id);assert.ok(matched);assert.equal(matched.reading.documents,2);assert.equal(matched.reading.positions,3);assert.ok(cross.readingScope.duplicate>=1);assert.equal(cross.recommendedIds[0],readingFixtureWord.id);
  await db.readingDocument.deleteMany({where:{id:{in:[sample1.id,sample2.id,sampleDuplicate.id]}}});
  const gaps=await readBreadthGaps(db,{snapshotId:first.snapshotId,band:1,minimum:3});
  const gap=gaps.items.find(x=>x.id===original.id);assert.ok(gap);assert.equal(gap.missingGlosses,1);assert.equal(gap.missingAssociations,1);assert.equal(gap.associations[0].partner,beta);
  assert.equal(await db.wordSense.count({where:{wordId:original.id}}),0,'Gap analysis is read-only');
  const gloss=gap.glosses[0],gapItem={kind:'sense' as const,wordId:original.id,expectedText:original.text,snapshotId:gloss.snapshotId,part:gloss.part,meaning:'缺口批量验证释义',sourceLine:gloss.sourceLine};
  await assert.rejects(()=>saveGapBatch(db,[gapItem,{...gapItem,expectedText:'stale'}]));
  assert.equal(await db.wordSense.count({where:{wordId:original.id}}),0,'Batch rollback on stale identity');
  assert.equal((await saveGapBatch(db,[gapItem])).senses,1);
  assert.equal((await saveGapBatch(db,[gapItem])).duplicates,1);
  const savedGap=await db.wordSense.findFirstOrThrow({where:{wordId:original.id,meaning:gapItem.meaning}});
  const assoc=gap.associations[0],gapChunk={kind:'collocation' as const,wordId:original.id,expectedText:original.text,snapshotId:assoc.snapshotId,pos:assoc.pos,relation:assoc.relation,partner:assoc.partner,senseId:savedGap.id,senseFingerprint:savedGap.fingerprint,phrase:beta+' '+alpha,meaning:'缺口批量搭配'};
  assert.equal((await saveGapBatch(db,[gapChunk])).collocations,1);
  assert.equal((await saveGapBatch(db,[gapChunk])).duplicates,1);
  await assert.rejects(()=>saveGapBatch(db,[{...gapChunk,senseFingerprint:'stale'}]));
  assert.equal((await db.word.findUniqueOrThrow({where:{id:original.id}})).mastery,'ACTIVE');
  await db.wordSenseCollocation.deleteMany({where:{senseId:savedGap.id}});await db.wordSense.delete({where:{id:savedGap.id}});
  const b=await db.word.findUniqueOrThrow({where:{normalized:beta}}),g=await db.word.findUniqueOrThrow({where:{normalized:gamma}});
  const now=new Date('2026-12-09T02:00:00Z'),day=86400000;
  const later={id:randomUUID(),action:'later' as const};
  const deferred=await recordBreadthDecision(db,b.id,later,now);
  assert.equal(deferred.decision.dueAt?.getTime(),now.getTime()+day);
  assert.equal((await recordBreadthDecision(db,b.id,later,now)).replayed,true);
  await assert.rejects(()=>recordBreadthDecision(db,b.id,{id:later.id,action:'known'},now));
  await assert.rejects(()=>recordBreadthDecision(db,b.id,{id:randomUUID(),action:'later'},now));
  const stats=await readBreadthStatus(db,now);
  assert.equal(stats.today.actions,1);assert.equal(stats.deferred,1);
  assert.equal((await syncActiveSamples(db,[{kind:'breadth',id:later.id,wordId:b.id,milliseconds:18000}])).saved,1);
  const timedStatus=await readBreadthStatus(db,now);
  assert.equal(timedStatus.pace.samples,stats.pace.samples+1);
  assert.equal(timedStatus.pace.minutes,Math.round((stats.pace.minutes+0.3)*10)/10);
  assert.equal(timedStatus.pace.promoted,stats.pace.promoted);
  assert.deepEqual(timedStatus.recommended,stats.recommended);
  assert.equal((await readBreadthStatus(db,new Date(now.getTime()+day))).due,1);
  const next=await recordBreadthDecision(db,b.id,{id:randomUUID(),action:'later'},new Date(now.getTime()+day));
  assert.equal(next.decision.dueAt?.getTime(),now.getTime()+4*day);
  await recordBreadthDecision(db,g.id,{id:randomUUID(),action:'known'},now);
  assert.equal((await db.word.findUniqueOrThrow({where:{id:g.id}})).mastery,'PASSIVE');
  // Re-import does not duplicate a batch, erase higher mastery or remove the history of a deferred word.
  const input={text:[alpha,beta,'ZZBREADTHFIXTUREBETA',delta].join('\n'),format:'txt' as const,column:0,header:false,sourceName:'CI synthetic known words'};
  const preview=await previewKnownWords(db,input);
  assert.equal(preview.unique,3);assert.equal(preview.duplicates,1);assert.equal(preview.promote,2);
  await assert.rejects(()=>applyKnownWords(db,{...input,id:preview.id,confirmed:false}));
  const applied=await applyKnownWords(db,{...input,id:preview.id,confirmed:true});
  assert.equal(applied.promoted,2);assert.equal(applied.unchanged,1);
  assert.equal((await applyKnownWords(db,{...input,id:preview.id,confirmed:true})).replayed,true);
  assert.equal(await db.knownVocabularyImportEntry.count({where:{importId:preview.id}}),3);
  assert.equal(await db.wordBreadthState.count({where:{wordId:b.id}}),0);
  assert.equal(await db.wordBreadthDecision.count({where:{wordId:b.id}}),2);
  assert.equal((await db.word.findUniqueOrThrow({where:{id:b.id}})).mastery,'PASSIVE');
  assert.equal((await db.word.findUniqueOrThrow({where:{normalized:alpha}})).mastery,'ACTIVE');
  assert.equal((await readFrequencyQueue(db,{snapshotId:first.snapshotId,mode:'ready'})).total,0);
  // An article-derived learning plan keeps its baseline and reuses personal words.
  const radarNew='zzradarfixturenew',radarOther='zzradarfixtureother';
  const document=await db.readingDocument.create({data:{name:'CI reading radar',text:[alpha,alpha,radarNew,radarNew,radarOther].join(' ')}});
  const before=await readReadingRadar(db,document.id);
  assert.equal(before.coverage.exactPercent,40);
  assert.equal(before.candidates[0].token,radarNew);
  assert.equal(before.candidates[0].count,2);
  const autoDoc=await db.readingDocument.create({data:{name:'CI automatic lookup',text:alpha+' '+radarOther}});
  const autoOffset=alpha.length+1;
  await assert.rejects(()=>captureReadingLookup(db,autoDoc.id,{token:radarOther,offset:autoOffset+1,pageStart:0},now));
  const captured=await captureReadingLookup(db,autoDoc.id,{token:radarOther,offset:autoOffset,pageStart:0},now);
  assert.equal(captured.created,true);assert.equal(captured.recorded,true);assert.equal(captured.word.mastery,'NEW');assert.equal(captured.word.meaning,'');
  const repeatCapture=await captureReadingLookup(db,autoDoc.id,{token:radarOther,offset:autoOffset,pageStart:0},now);
  assert.equal(repeatCapture.created,false);assert.equal(repeatCapture.recorded,false);
  const preservedCapture=await captureReadingLookup(db,autoDoc.id,{token:alpha,offset:0,pageStart:0},now);
  assert.equal(preservedCapture.word.mastery,'ACTIVE');assert.equal(preservedCapture.word.meaning,original.meaning);
  assert.equal(await db.vocabularyEncounter.count({where:{wordId:captured.word.id}}),1);
  assert.ok((await readBreadthPool(db,{filter:'missing'},now)).items.some(x=>x.id===captured.word.id));
  const fillRow=(await readBreadthFill(db,1,now)).items.find(x=>x.id===captured.word.id);assert.ok(fillRow);assert.equal(fillRow.reference,null);
  await db.dictionaryEntryReference.create({data:{snapshotId:dictionary.snapshotId,normalized:radarOther,headword:radarOther,translation:'n. 补全测试',definition:'fixture',phonetic:'fixture',part:'n.',exchange:'',sourcePos:'n:100'}});
  const fillRef=(await readBreadthFill(db,1,now)).items.find(x=>x.id===captured.word.id)?.reference;assert.ok(fillRef);
  const fillItem={wordId:captured.word.id,expectedText:captured.word.text,mode:'dictionary' as const,snapshotId:fillRef.snapshotId,token:fillRef.token};
  await assert.rejects(()=>applyBreadthFill(db,[{...fillItem,token:'stale'}]));
  assert.equal((await db.word.findUniqueOrThrow({where:{id:captured.word.id}})).meaning,'');
  assert.equal((await applyBreadthFill(db,[fillItem])).words,1);
  await assert.rejects(()=>applyBreadthFill(db,[fillItem]));
  const filledWord=await db.word.findUniqueOrThrow({where:{id:captured.word.id}});assert.equal(filledWord.meaning,'n. 补全测试');assert.equal(filledWord.mastery,'NEW');
  assert.ok((await readBreadthPool(db,{filter:'ready'},now)).items.some(x=>x.id===filledWord.id));
  // Restore the fixture's blank meaning for the existing radar coverage assertions.
  await db.word.update({where:{id:filledWord.id},data:{meaning:'',part:'',phonetic:''}});
  await assert.rejects(()=>saveReadingRadar(db,document.id,{digest:before.digest,tokens:[alpha]}));
  const saved=await saveReadingRadar(db,document.id,{digest:before.digest,tokens:[radarNew]});
  assert.equal(saved.createdWords,1);
  assert.equal(saved.addedLinks,1);
  const after=await readReadingRadar(db,document.id);
  assert.equal(after.plans[0].baselinePercent,40);
  assert.equal(after.plans[0].projectedPercent,80);
  assert.equal(after.plans[0].currentPercent,40);
  assert.equal(after.plans[0].missingMeaning,1);
  await fillRadarMeaning(db,document.id,saved.id,{token:radarNew,meaning:'测试释义'});
  await assert.rejects(()=>fillRadarMeaning(db,document.id,saved.id,{token:radarNew,meaning:'覆盖已有释义'}));
  const w=await db.word.findUniqueOrThrow({where:{normalized:radarNew}});
  assert.equal(w.meaning,'测试释义');
  assert.equal(w.mastery,'NEW');
  assert.equal(await db.vocabularyEncounter.count({where:{wordId:w.id}}),0);
  await recordBreadthDecision(db,w.id,{id:randomUUID(),action:'known'},now);
  const learned=await readReadingRadar(db,document.id);
  assert.equal(learned.plans[0].currentPercent,80);
  assert.equal(learned.plans[0].known,1);
  assert.equal(learned.plans[0].deltaPercent,40);
  assert.equal((await saveReadingRadar(db,document.id,{digest:before.digest,tokens:[radarNew]})).replayed,true);
  assert.equal(await db.readingRadarPlan.count({where:{documentId:document.id}}),1);
  // Isolated personal units: independent mastery, stale content and archive checks.
  const s1=await db.wordSense.create({data:{wordId:original.id,part:'n.',meaning:'测试义项一',fingerprint:hash('sense-one')}});
  const s2=await db.wordSense.create({data:{wordId:original.id,part:'v.',meaning:'测试义项二',fingerprint:hash('sense-two'),mastery:'ACTIVE'}});
  const single=await db.wordSense.create({data:{wordId:b.id,part:'n.',meaning:'独立义项',fingerprint:hash('sense-single')}});
  const chunk=await db.wordSenseCollocation.create({data:{senseId:s1.id,senseFingerprint:s1.fingerprint,phrase:alpha+' test',meaning:'测试搭配',kind:'fixed',fingerprint:hash('chunk')}});
  const range={snapshotId:first.snapshotId,band:'1'};
  const multi=await expansionQueue(db,{kind:'sense',...range});
  assert.equal(multi.items.some(x=>x.id===s1.id),true);assert.equal(multi.items.some(x=>x.id===single.id),false);
  const senseContext=multi.senseContexts.find(row=>row.wordId===original.id);
  assert.ok(senseContext);
  assert.ok(senseContext.known.some(row=>row.id===s2.id&&row.mastery==='ACTIVE'));
  assert.ok(!senseContext.known.some(row=>row.id===s1.id));
  assert.ok(senseContext.knownCount>=senseContext.known.length);
  assert.ok(!multi.items.some(row=>row.id===s2.id));
  const knownGaps=await expansionQueue(db,{kind:'sense',...range,knownOnly:'true'});
  assert.ok(knownGaps.gapSummary&&knownGaps.gapSummary.headwords>=1&&knownGaps.gapSummary.ready>=1);
  assert.ok(knownGaps.items.some(row=>row.id===s1.id&&row.familiarRanked===true));
  assert.deepEqual(knownGaps.gapSummary,multi.gapSummary);
  assert.equal((await expansionQueue(db,{kind:'sense',...range,knownOnly:'true',ids:s1.id})).gapSummary,null);
  await assert.rejects(()=>expansionQueue(db,{kind:'collocation',knownOnly:'true'}));
  await assert.rejects(()=>expansionQueue(db,{kind:'sense',knownOnly:'true',scheduled:'true'}));
  assert.deepEqual((await expansionQueue(db,{kind:'sense',...range,ids:s1.id})).senseContexts,senseContext?[senseContext]:[]);
  assert.equal((await expansionQueue(db,{kind:'sense',multiOnly:'false',...range})).items.some(x=>x.id===single.id),true);
  assert.equal((await expansionQueue(db,{kind:'collocation',category:'fixed',...range})).items.find(x=>x.id===chunk.id)?.fingerprint,chunk.fingerprint);
  const a={senseId:s1.id,senseFingerprint:s1.fingerprint};
  const deferAt=new Date('2026-12-09T01:00:00Z'),deferId=randomUUID();
  const scheduledBefore=await expansionQueue(db,{kind:'sense',multiOnly:'false',scheduled:'true'},deferAt);
  assert.ok(scheduledBefore.items.some(row=>row.id===s1.id&&row.familiarRanked===true));
  const planBefore=await readDailyBreadthSchedule(db,deferAt);
  const sensePlanBefore=planBefore.specialties.find(row=>row.kind==='sense');assert.ok(sensePlanBefore);
  assert.deepEqual(sensePlanBefore.ids,scheduledBefore.items.map(row=>row.id));
  assert.equal(sensePlanBefore.familiarFresh,scheduledBefore.items.filter(row=>!row.dueAt&&row.familiarRanked===true).length);
  assert.ok((sensePlanBefore.familiarFresh??0)>=1);
  const beforeGap=await expansionQueue(db,{kind:'sense',...range,knownOnly:'true'},deferAt);
  const firstDefer=await deferExpansion(db,'sense',s1.id,{...a,requestId:deferId},deferAt);
  const afterGap=await expansionQueue(db,{kind:'sense',...range,knownOnly:'true'},deferAt);
  assert.ok(beforeGap.gapSummary&&afterGap.gapSummary);
  assert.equal(afterGap.gapSummary.senses,beforeGap.gapSummary.senses);
  assert.equal(afterGap.gapSummary.ready,beforeGap.gapSummary.ready-1);
  assert.equal(afterGap.gapSummary.cooling,beforeGap.gapSummary.cooling+1);
  assert.ok(!afterGap.items.some(item=>item.id===s1.id));
  const planAfterDefer=await readDailyBreadthSchedule(db,deferAt);const plannedSense=planAfterDefer.specialties.find(s=>s.kind==='sense');assert.ok(plannedSense);assert.equal(plannedSense.processed,1);assert.equal(plannedSense.left,19);assert.ok(!plannedSense.ids.includes(s1.id));
  assert.equal(firstDefer.dueAt.getTime(),deferAt.getTime()+86400000);
  assert.equal((await deferExpansion(db,'sense',s1.id,{...a,requestId:randomUUID()},new Date(deferAt.getTime()+1000))).dueAt.getTime(),firstDefer.dueAt.getTime());
  assert.equal((await expansionQueue(db,{kind:'sense',...range,ids:s1.id},deferAt)).items.length,0);
  const returned=await expansionQueue(db,{kind:'sense',...range,ids:s1.id},firstDefer.dueAt);
  assert.equal(returned.items[0]?.id,s1.id);assert.equal(returned.items[0]?.dueAt?.getTime(),firstDefer.dueAt.getTime());
  const nextDeferResult=await deferExpansion(db,'sense',s1.id,{...a,requestId:randomUUID()},firstDefer.dueAt);
  assert.equal(nextDeferResult.dueAt.getTime(),firstDefer.dueAt.getTime()+3*86400000);
  await assert.rejects(()=>confirmExpansion(db,'sense',s1.id,{...a,senseFingerprint:'stale'}));
  assert.equal((await confirmExpansion(db,'sense',s1.id,a)).promoted,true);
  assert.equal((await db.wordSense.findUniqueOrThrow({where:{id:s1.id}})).breadthDueAt,null);
  assert.equal((await confirmExpansion(db,'sense',s1.id,a)).promoted,false);
  assert.equal(await db.expansionBreadthDecision.count({where:{kind:'sense',entityId:s1.id,action:'known'}}),1);
  assert.equal(await db.expansionBreadthDecision.count({where:{kind:'sense',entityId:s1.id,action:'later'}}),2);
  assert.equal((await confirmExpansion(db,'sense',s2.id,{senseId:s2.id,senseFingerprint:s2.fingerprint})).promoted,false);
  const c={...a,fingerprint:chunk.fingerprint,version:chunk.version};
  const chunkDeferred=await deferExpansion(db,'collocation',chunk.id,{...c,requestId:randomUUID()},deferAt);
  assert.equal(chunkDeferred.dueAt.getTime(),deferAt.getTime()+86400000);
  assert.equal((await expansionQueue(db,{kind:'collocation',...range,ids:chunk.id},deferAt)).items.length,0);
  await assert.rejects(()=>deferExpansion(db,'collocation',chunk.id,{...c,version:chunk.version+1,requestId:randomUUID()},deferAt));
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,{...c,fingerprint:'stale'}));
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,{...c,version:chunk.version+1}));
  assert.equal((await confirmExpansion(db,'collocation',chunk.id,c)).promoted,true);
  assert.equal((await db.wordSenseCollocation.findUniqueOrThrow({where:{id:chunk.id}})).breadthDueAt,null);
  assert.equal((await confirmExpansion(db,'collocation',chunk.id,c)).promoted,false);
  assert.equal((await db.wordSense.findUniqueOrThrow({where:{id:s2.id}})).mastery,'ACTIVE');
  assert.equal((await db.word.findUniqueOrThrow({where:{id:original.id}})).mastery,'ACTIVE');
  assert.equal((await db.wordSense.findUniqueOrThrow({where:{id:s1.id}})).reviewVersion,s1.reviewVersion);
  assert.equal((await db.wordSenseCollocation.findUniqueOrThrow({where:{id:chunk.id}})).reviewVersion,chunk.reviewVersion);
  // Recognition snapshots are independent from both breadth mastery and FSRS.
  const recognitionBefore=await db.wordSenseCollocation.findUniqueOrThrow({where:{id:chunk.id}});
  const recognition={version:1,id:randomUUID(),startedAt:'2026-12-11T01:00:00.000Z',finishedAt:'2026-12-11T01:01:00.000Z',items:[{id:chunk.id,version:recognitionBefore.version,known:false}]};
  const recognized=await Promise.all([saveRecognitionRound(db,recognition),saveRecognitionRound(db,recognition)]);
  assert.deepEqual(recognized[0],recognized[1]);
  assert.equal(await db.collocationRecognitionRound.count({where:{id:recognition.id}}),1);
  assert.deepEqual(recognized[0].items,[{...recognition.items[0],phrase:recognitionBefore.phrase,meaning:recognitionBefore.meaning,example:recognitionBefore.sourceText??'',senseFingerprint:recognitionBefore.senseFingerprint,collocationFingerprint:recognitionBefore.fingerprint}]);
  assert.deepEqual(await db.wordSenseCollocation.findUniqueOrThrow({where:{id:chunk.id}}),recognitionBefore);
  assert.deepEqual((await readRecognitionRounds(db))[0],recognized[0]);
  const recognitionNow=recognized[0].savedAt;
  const cooledRecognition=await collocationReviewQueue(db,undefined,recognitionNow,10,s1.id,true);
  assert.equal(cooledRecognition.items.length,0);
  assert.equal(cooledRecognition.recognition?.cooling,1);
  const recallUnchanged=await collocationReviewQueue(db,undefined,recognitionNow,10,s1.id);
  assert.deepEqual(recallUnchanged.items.map(item=>item.id),[chunk.id]);
  const retryRecognition=await collocationReviewQueue(db,undefined,new Date(recognitionNow.getTime()+86400000),10,s1.id,true);
  assert.equal(retryRecognition.recognition?.reinforce,1);
  assert.deepEqual(retryRecognition.items.map(item=>item.id),[chunk.id]);
  await assert.rejects(()=>saveRecognitionRound(db,{...recognition,items:[{...recognition.items[0],known:true}]}),/轮次标识/);
  await assert.rejects(()=>saveRecognitionRound(db,{...recognition,id:randomUUID(),items:[{...recognition.items[0],version:recognitionBefore.version+1}]}),/已变化/);
  await db.wordSense.update({where:{id:s1.id},data:{archivedAt:new Date()}});
  assert.deepEqual(await saveRecognitionRound(db,recognition),recognized[0]);
  await assert.rejects(()=>saveRecognitionRound(db,{...recognition,id:randomUUID()}),/已变化/);
  await assert.rejects(()=>confirmExpansion(db,'collocation',chunk.id,c));
  const snapshotTime=new Date('2026-12-09T02:00:00Z');
  await captureVocabularySnapshot(db,snapshotTime);
  const snap=await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}});
  await db.word.update({where:{id:original.id},data:{mastery:'NEW'}});
  await captureVocabularySnapshot(db,new Date(snapshotTime.getTime()+60000));
  const decreased=await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}});
  assert.equal(decreased.knownForms,snap.knownForms-1);
  assert.equal(await db.vocabularyDailySnapshot.count({where:{date:'2026-12-09'}}),1);
  await captureVocabularySnapshot(db,snapshotTime);
  assert.equal((await db.vocabularyDailySnapshot.findUniqueOrThrow({where:{date:'2026-12-09'}})).capturedAt.getTime(),decreased.capturedAt.getTime());
  // Daily sense counts are genuine current observations, including empty states.
  const activeScope={archivedAt:null};
  const activeRows=await db.wordSense.findMany({where:activeScope,select:{wordId:true,mastery:true}});
  assert.equal(decreased.senseTotal,activeRows.length);
  assert.equal(decreased.senseKnown,activeRows.filter(s=>['PASSIVE','LEARNING','ACTIVE'].includes(s.mastery)).length);
  assert.equal(decreased.wordsWithSenses,new Set(activeRows.map(s=>s.wordId)).size);
  // A retained milestone outside the 90 displayed observations still appears in the archive.
  const fixtureDates=['2020-01-01','2020-01-02','2020-01-03',...Array.from({length:91},(_,i)=>new Date(Date.UTC(2021,0,1+i)).toISOString().slice(0,10))];
  const historical=(date:string,headwordEstimate:number,method='lexical-v1')=>({date,capturedAt:new Date(date+'T02:00:00Z'),method,recorded:headwordEstimate,knownForms:headwordEstimate,headwordEstimate,knownPhrases:0});
  assert.equal(await db.vocabularyDailySnapshot.count({where:{date:{in:fixtureDates}}}),0);
  try{
   await db.vocabularyDailySnapshot.createMany({data:[historical(fixtureDates[0],10000,'unrelated-method'),historical(fixtureDates[1],2100),{...historical(fixtureDates[2],3100),senseTotal:5,senseKnown:3,wordsWithSenses:4},...fixtureDates.slice(3).map(date=>historical(date,100))]});
   const report=await readVocabularyMilestones(db,new Date('2026-12-10T00:00:00Z'));
   const two=report.milestones.find(m=>m.goal===2000)!,three=report.milestones.find(m=>m.goal===3000)!;
   assert.equal(report.history.some(s=>s.date===fixtureDates[1]),false);
   assert.equal(two.firstObserved?.date,fixtureDates[1]);assert.equal(two.firstObserved?.senseKnown,null);
   assert.equal(three.firstObserved?.date,fixtureDates[2]);assert.equal(three.firstObserved?.senseKnown,3);
   assert.equal(two.status,report.headwordEstimate>=2000?'reached':'previously-observed');
   assert.equal(report.milestones.find(m=>m.goal===10000)?.firstObserved,null);
  }finally{await db.vocabularyDailySnapshot.deleteMany({where:{date:{in:fixtureDates}}})}
  // Invoke the actual controller methods on the isolated database. DTO transport
  // validation is covered separately; this tests the real transaction and reads.
  const controller=new AppController(db);
  const bank=await db.bank.create({data:{name:'CI curation regression',nameKey:'ci curation regression'}});
  await db.bankWord.createMany({data:[{bankId:bank.id,wordId:original.id},{bankId:bank.id,wordId:b.id}]});
  const page=await controller.bankSenseCuration(bank.id,'0','1',undefined,'all');
  assert.equal(page.total,2);assert.equal(page.items.length,1);
  assert.ok(page.items[0].dictionaryCandidates.some(x=>x.part==='n.'&&x.meaning==='测试释义'));
  const items=[
   {wordId:original.id,expectedText:original.text,part:'adj.',meaning:'审核回归甲',example:'This '+original.text+' is a test.'},
   {wordId:b.id,expectedText:b.text,part:'adj.',meaning:'审核回归乙',example:''}
  ];
  const scope={wordId:{in:[original.id,b.id]}},beforeCount=await db.wordSense.count({where:scope});
  const quality=await controller.previewBankSenseCuration(bank.id,{items});
  assert.equal(quality.summary.checked,2);assert.equal(quality.summary.missingExample,1);
  assert.equal(quality.summary.exampleFormat,0);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount,'Preview must remain read-only');
  const wrongMember={items:[items[0],{...items[1],wordId:g.id,expectedText:g.text}]};
  await assert.rejects(()=>controller.previewBankSenseCuration(bank.id,wrongMember));
  await assert.rejects(()=>controller.saveBankSenseCuration(bank.id,wrongMember));
  const stale={items:[items[0],{...items[1],expectedText:'renamed fixture'}]};
  await assert.rejects(()=>controller.previewBankSenseCuration(bank.id,stale),/改名/);
  await assert.rejects(()=>controller.saveBankSenseCuration(bank.id,stale),/改名/);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount,'Rejected batch must not write any sense');
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).created,2);
  const stored=await db.wordSense.findFirstOrThrow({where:{wordId:original.id,part:'adj.',meaning:'审核回归甲'}});
  assert.equal(await db.wordSenseExample.count({where:{senseId:stored.id,text:items[0].example}}),1);
  const savedWithoutExample=await db.wordSense.findFirstOrThrow({where:{wordId:b.id,part:'adj.',meaning:'审核回归乙'}});
  assert.equal(savedWithoutExample.example,'');
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).duplicates,2);
  assert.equal(await db.wordSense.count({where:scope}),beforeCount+2);
  await db.wordSense.update({where:{id:stored.id},data:{archivedAt:new Date()}});
  const repeatedQuality=await controller.previewBankSenseCuration(bank.id,{items});
  assert.equal(repeatedQuality.summary.existing,2);
  assert.ok(repeatedQuality.rows[0].issues.some(x=>x.code==='archived'));
  assert.ok(repeatedQuality.rows[1].issues.some(x=>x.code==='existing'));
  assert.equal((await controller.saveBankSenseCuration(bank.id,{items})).duplicates,2);
  assert.ok((await db.wordSense.findUniqueOrThrow({where:{id:stored.id}})).archivedAt);
  // Real persistence and read-only transfer report verification, with fixed event times.
  const transferNow=new Date('2026-12-10T00:00:00Z'),transferWord=await db.word.create({data:{text:'zztransferfixture',normalized:'zztransferfixture',meaning:'迁移验证',mastery:'NEW'}});
  const transferId=transferWord.id;
  await recordBreadthDecision(db,transferId,{id:randomUUID(),action:'known'},new Date('2026-12-01T00:00:00Z'));
  await db.vocabularyEncounter.createMany({data:[
   {id:randomUUID(),wordId:transferId,kind:'reading_lookup',createdAt:new Date('2026-12-02T00:00:00Z')},
   {id:randomUUID(),wordId:transferId,kind:'chat_seen',createdAt:new Date('2026-12-03T00:00:00Z')},
   {id:randomUUID(),wordId:transferId,kind:'chat_used',createdAt:new Date('2026-08-01T00:00:00Z')}
  ]});
  const contextReport=await readVocabularyTransfer(db,{filter:'needsContext'},transferNow);
  const contextRow=contextReport.items.find(w=>w.id===transferId);assert.ok(contextRow);assert.equal(contextRow.counts.chat_used,0);assert.equal(contextRow.counts.chat_seen,1);
  await db.practiceAttempt.create({data:{id:randomUUID(),wordId:transferId,kind:'review',correct:true,createdAt:new Date('2026-12-04T00:00:00Z')}});
  assert.ok((await readVocabularyTransfer(db,{filter:'needsOutput'},transferNow)).items.some(w=>w.id===transferId));
  await db.vocabularyEncounter.create({data:{id:randomUUID(),wordId:transferId,kind:'chat_used',createdAt:new Date('2026-12-05T00:00:00Z')}});
  await db.practiceAttempt.create({data:{id:randomUUID(),wordId:transferId,kind:'review',correct:false,createdAt:new Date('2026-12-06T00:00:00Z')}});
  const beforeTransfer=await db.word.findUniqueOrThrow({where:{id:transferId}});
  const ordered=await readVocabularyTransfer(db,{filter:'ordered'},transferNow);
  const transferRow=ordered.items.find(w=>w.id===transferId);assert.ok(transferRow);assert.equal(transferRow.recallRisk,true);
  assert.deepEqual(transferRow.scenes,['reading','chat']);assert.equal(transferRow.counts.recall_success,1);assert.equal(transferRow.counts.recall_miss,1);
  assert.ok((await readVocabularyTransfer(db,{filter:'recallRisk'},transferNow)).items.some(w=>w.id===transferId));
  assert.ok((await readVocabularyTransfer(db,{filter:'multiScene'},transferNow)).items.some(w=>w.id===transferId));
  await assert.rejects(()=>readVocabularyTransfer(db,{filter:'bad'},transferNow));
  await assert.rejects(()=>readVocabularyTransfer(db,{page:0},transferNow));
  assert.deepEqual(await db.word.findUniqueOrThrow({where:{id:transferId}}),beforeTransfer);
  const lifecycle=await readWordLifecycle(db,transferId,transferNow);
  assert.equal(lifecycle.milestones.find(m=>m.kind==='promotion')?.at,'2026-12-01T00:00:00.000Z');
  assert.equal(lifecycle.milestones.find(m=>m.kind==='recall')?.at,'2026-12-04T00:00:00.000Z');
  assert.equal(lifecycle.milestones.find(m=>m.kind==='output')?.at,'2026-08-01T00:00:00.000Z','lifecycle includes history beyond 90 days');
  assert.equal(lifecycle.milestones.find(m=>m.kind==='context')?.at,null);
  assert.ok(lifecycle.recent.some(e=>e.kind==='review'&&e.correct===false));
  const profile=await readWordProfile(db,transferId,transferNow);
  assert.equal(profile.recall.days,2);assert.equal(profile.recall.missedDays,1);assert.equal(profile.transfer?.counts.chat_used,1);
  assert.equal(profile.knowledge.senseTotal,0);
  assert.deepEqual(await db.word.findUniqueOrThrow({where:{id:transferId}}),beforeTransfer);
  await assert.rejects(()=>readWordLifecycle(db,'missing-profile-fixture',transferNow));
  // Indexed candidate lookup must include old and long documents; exact verification rejects false positives.
  const term='zzcorpusindexfixture',longText='background '.repeat(12000)+term+' ＺＺＣＯＲＰＵＳＩＮＤＥＸＦＩＸＴＵＲＥ.';
  const oldDoc=await db.readingDocument.create({data:{name:'CI indexed long document',text:longText,updatedAt:new Date('2020-01-01')}});
  const splitDoc=await db.readingDocument.create({data:{name:'CI phrase near miss',text:term+'-suffix'}});
  await db.readingDocument.createMany({data:Array.from({length:101},(_,i)=>({name:'CI unrelated '+i,text:'unrelated background'}))});
  const indexed=await readPersonalCorpus(db,[term]);
  assert.equal(indexed.scope.candidateTotal,2);
  assert.equal(indexed.documents.total,1);
  assert.equal(indexed.documents.valued,1);
  assert.ok(indexed.documents.learningItems[0].value);
  assert.equal(indexed.documents.learningItems[0].value?.targetOccurrences,2);
  assert.deepEqual(indexed.documents.items.find(d=>d.id===oldDoc.id)?.hits,[{term,count:2}]);
  assert.equal(indexed.documents.items.some(d=>d.id===splitDoc.id),false);
  await db.readingDocument.update({where:{id:oldDoc.id},data:{text:'unrelated revised'}});
  assert.equal((await readPersonalCorpus(db,[term])).documents.total,0,'Index follows document edits automatically');
  await db.readingDocument.delete({where:{id:splitDoc.id}});
  assert.equal((await readPersonalCorpus(db,[term])).scope.candidateTotal,0,'Index follows deletion');
  await verifyReadingAssessment(db,original.id);
  const jt=new Date(),fixture={version:1,since:new Date(jt.getTime()-40*86400000).toISOString(),total:20,sprintMinutes:10,sprintTarget:10,ids:[original.id],reinforcement:0,secondsPerWord:30};
  assert.equal((await readServerJointPlan(db)).revision,null);
  const archivedFixtures=Array.from({length:30},(_,i)=>({plan:{...fixture,since:new Date(Date.parse(fixture.since)-(i+1)*86400000).toISOString()},until:new Date(Date.parse(fixture.since)-i*86400000).toISOString()}));
  assert.equal(await db.jointLearningPlanArchive.count(),0);
  await verifyJointPlanBoundaries(db);
  const importedJointPlan=await mutateServerJointPlan(db,{mode:'import',expectedRevision:null,store:{version:2,current:fixture,history:archivedFixtures}},jt);assert.equal(importedJointPlan.revision,1);
  try{
   await assert.rejects(()=>mutateServerJointPlan(db,{mode:'save',expectedRevision:null,plan:fixture},jt),/服务器联合计划已更新/);
   const later=new Date(jt.getTime()+1),saved=await mutateServerJointPlan(db,{mode:'save',expectedRevision:1,plan:fixture},later);
   assert.equal(saved.revision,2);assert.equal(saved.store.current?.since,later.toISOString());assert.equal(saved.store.history[0].until,later.toISOString());
   await assert.rejects(()=>mutateServerJointPlan(db,{mode:'import',expectedRevision:null,store:fixture},later),/服务器联合计划已更新/);
   assert.equal((await db.jointLearningPlanStore.findUniqueOrThrow({where:{id:1}})).revision,2);
   await assert.rejects(()=>readJointLearningProgress(db,fixture.since,JSON.stringify(fixture.ids),later),/计划观察范围已过期/);
   assert.equal(saved.store.history.length,30);
   assert.equal(await db.jointLearningPlanArchive.count(),31);
   const comparison=await readJointPlanComparison(db,later);assert.equal(comparison.total,31);assert.equal(comparison.scanned,30);
   assert.equal(comparison.groups.find(g=>g.kind==='mixed')?.plans,30);assert.equal(comparison.groups.find(g=>g.kind==='sprint')?.plans,0);
   assert.equal(comparison.groups.find(g=>g.kind==='mixed')?.sprintTarget,300);
   const page=await listJointPlanArchive(db,saved.store.history[29].plan.since,later);
   assert.deepEqual(page,{items:[archivedFixtures[29]],hasMore:false});
   assert.equal((await readStoredJointPlanProgress(db,archivedFixtures[29].plan.since,later)).closed,true);
   await assert.rejects(()=>listJointPlanArchive(db,'invalid',later),/无效历史计划游标/);
   const archived=await readStoredJointPlanProgress(db,fixture.since,later);
   assert.equal(archived.closed,true);assert.equal(archived.since,fixture.since);
   assert.equal((await readStoredJointPlanProgress(db,later.toISOString(),later)).closed,false);
   await assert.rejects(()=>readStoredJointPlanProgress(db,new Date(jt.getTime()-71*86400000).toISOString(),later),/服务器未保留/);
  }finally{await db.jointLearningPlanArchive.deleteMany();await db.jointLearningPlanStore.deleteMany({where:{id:1}})}
  const strategyNow=new Date('2026-12-10T04:00:00Z'),strategyInput={date:'2026-12-10',label:'CI '+randomUUID()};
  const observationBefore=await readStrategyObservations(db);
  const strategyIds:string[]=[];
  try{
   const a=await saveStrategyObservation(db,strategyInput,strategyNow);strategyIds.push(a.id);
   const replay=await saveStrategyObservation(db,strategyInput,strategyNow);assert.equal(replay.id,a.id);
   const b=await saveStrategyObservation(db,{...strategyInput,label:strategyInput.label+' second'},strategyNow);strategyIds.push(b.id);
   const report=await readStrategyObservations(db);assert.equal(report.total,observationBefore.total+2);
   assert.ok(report.items.some(x=>x.id===a.id));assert.ok(report.items.some(x=>x.id===b.id));
   await assert.rejects(()=>saveStrategyObservation(db,{...strategyInput,date:'2026-12-11'},strategyNow),/无效策略调整/);
   const end=new Date('2026-12-17T16:00:00Z');
   await assert.rejects(()=>freezeStrategyObservation(db,a.id,new Date(end.getTime()-1)),/观察期尚未结束/);
   const expected=await readLearningTrend(db,end,15);
   const frozen=await freezeStrategyObservation(db,a.id,end);
   assert.deepEqual(frozen.snapshot,{version:1,...expected.observation});assert.equal(frozen.frozenAt?.toISOString(),end.toISOString());
   const repeated=await freezeStrategyObservation(db,a.id,new Date('2028-01-01T00:00:00Z'));
   assert.deepEqual(repeated,frozen);
   const archivedRow=(await readStrategyObservations(db)).items.find(x=>x.id===a.id);assert.deepEqual(archivedRow,{...frozen,executionDays:[]});
   const prefix=strategyInput.label;
   for(let i=0;i<31;i++){const item=await saveStrategyObservation(db,{...strategyInput,label:prefix+' extra '+i},strategyNow);strategyIds.push(item.id)}
   const filtered=await readStrategyObservations(db,'all',prefix,null,strategyNow);assert.equal(filtered.today,'2026-12-10');assert.equal(filtered.matched,33);assert.equal(filtered.items.length,30);assert.ok(filtered.nextCursor);
   const second=await readStrategyObservations(db,'all',prefix,filtered.nextCursor);assert.equal(second.items.length,3);assert.equal(second.nextCursor,null);
   assert.equal(new Set([...filtered.items,...second.items].map(x=>x.id)).size,33);
   assert.ok(filtered.overlapCounts[filtered.items[0].id]>=32);
   const onlyFrozen=await readStrategyObservations(db,'frozen',prefix);assert.equal(onlyFrozen.matched,1);assert.equal(onlyFrozen.items[0].id,a.id);assert.ok(onlyFrozen.overlapCounts[a.id]>=32);
   const onlyPending=await readStrategyObservations(db,'pending',prefix);assert.equal(onlyPending.matched,32);assert.ok(onlyPending.items.every(x=>!x.frozenAt));
   await assert.rejects(()=>readStrategyObservations(db,'all',prefix,'missingcursor'),/分页位置失效/);
   const evidence=await readStrategyRepeatEvidence(db,a.id,strategyNow);
   assert.equal(evidence.total,1);assert.equal(evidence.items[0].id,a.id);assert.ok(evidence.overlapCounts[a.id]>=32);
   assert.ok(evidence.earliest>='2026-12-25');assert.equal(evidence.today,'2026-12-10');
   await assert.rejects(()=>readStrategyRepeatEvidence(db,'missing-observation',strategyNow),/策略档案不存在/);
   const reportAt=new Date('2026-12-11T04:00:00Z'),execution={date:'2026-12-11',status:'partial'};
   await assert.rejects(()=>saveStrategyExecution(db,b.id,{...execution,date:'2026-12-10'},strategyNow),/只能记录/);
   const feedback=await saveStrategyExecution(db,b.id,execution,reportAt);
   const executionEvidence=await readStrategyRepeatEvidence(db,b.id,reportAt);assert.deepEqual(executionEvidence.items[0].executionDays,[feedback]);
   assert.deepEqual(await saveStrategyExecution(db,b.id,execution,reportAt),feedback);
   await assert.rejects(()=>saveStrategyExecution(db,b.id,{...execution,status:'done'},reportAt),/已记录/);
   await assert.rejects(()=>saveStrategyExecution(db,a.id,execution,reportAt),/只能记录/);
   assert.deepEqual((await readStrategyObservations(db,'all',strategyInput.label+' second')).items[0].executionDays,[feedback]);
   const daily=await readDailyStrategyObservations(db,new Date('2026-12-17T15:59:59Z'));
   assert.ok(daily.active>=32);assert.equal(daily.today,'2026-12-17');assert.ok(daily.items.every(x=>x.date<='2026-12-17'&&x.observedDays<=6));
   assert.ok(daily.items.length<=3);
   const nextDaily=await readDailyStrategyObservations(db,new Date('2026-12-17T16:00:00Z'));
   await assert.rejects(()=>saveStrategyExecution(db,b.id,{date:'2026-12-18',status:'done'},new Date('2026-12-17T16:00:00Z')),/只能记录/);
   assert.ok(nextDaily.ready>=32);assert.equal(nextDaily.today,'2026-12-18');assert.ok(nextDaily.items.every(x=>x.date>='2026-12-11'));
   const concurrentDate='2026-12-12',concurrentAt=new Date('2026-12-12T04:00:00Z');
   const race=await Promise.allSettled([
    saveStrategyExecution(db,b.id,{date:concurrentDate,status:'done'},concurrentAt),
    saveStrategyExecution(db,b.id,{date:concurrentDate,status:'skipped'},concurrentAt)
   ]);
   assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
   const winner=race.find(r=>r.status==='fulfilled'),loser=race.find(r=>r.status==='rejected');
   if(!winner||!loser)throw Error('Expected one committed feedback and one conflict');
   assert.match(String(loser.reason),/已记录/);
   assert.deepEqual(await saveStrategyExecution(db,b.id,{date:concurrentDate,status:winner.value.status},concurrentAt),winner.value);
   const freezes=await Promise.all([freezeStrategyObservation(db,b.id,end),freezeStrategyObservation(db,b.id,new Date(end.getTime()+1000))]);
   assert.deepEqual(freezes[0],freezes[1]);
   assert.deepEqual(freezes[0].executionDays,[feedback,winner.value]);
   assert.deepEqual((await readStrategyRepeatEvidence(db,b.id,end)).items[0],freezes[0]);
   assert.equal((await readStrategyObservations(db,'all',prefix,null,end)).today,'2026-12-18');
  }finally{await db.strategyObservation.deleteMany({where:{id:{in:strategyIds}}})}
  await verifyRecallPool(db,original.id);
  // Positive fixture: make an A2 passage eligible even for a B1 catalog request.
  // This runs last on the explicitly isolated CI database.
  const outside=longPassages.find(p=>p.id==='a2:long-library:v1')!;
  const forms=[...new Set(tokenize(outside.paragraphs.join('\n\n')))];
  await db.word.createMany({data:forms.map(normalized=>({normalized,text:normalized,meaning:'CI fixture',mastery:'PASSIVE'})),skipDuplicates:true});
  await db.word.updateMany({where:{normalized:{in:forms}},data:{mastery:'PASSIVE'}});
  const allLevels=await readReadingCatalog(db,'all',false,'sixteen seats');
  const b1Only=await readReadingCatalog(db,'B1',false,'sixteen seats');
  assert.ok('portfolios' in allLevels&&allLevels.portfolios&&'portfolios' in b1Only&&b1Only.portfolios);
  assert.ok(allLevels.portfolios.some(plan=>plan.rows.some(row=>row.kind==='lab'&&row.id===outside.id)),'Fixture must actually select the A2 article');
  assert.ok(b1Only.items.length>0&&b1Only.items.every(item=>item.level==='B1'),'Catalog still respects its requested level');
  assert.deepEqual(b1Only.portfolios,allLevels.portfolios,'Portfolio scope must be independent of catalog level');
  // Replaying the same normalized set must respect any later manual changes.
  {
   const repeatKeys=['zzknownreplayfirst','zzknownreplaysecond','zzknownreplaythird'];
   const initial={...input,text:repeatKeys.join('\n')};
   const fresh=await previewKnownWords(db,initial);
   assert.equal(fresh.create,3);
   await applyKnownWords(db,{...initial,id:fresh.id,confirmed:true});
   for(const [i,mastery] of (['NEW','LEARNING','ACTIVE'] as const).entries()){
    await db.word.update({where:{normalized:repeatKeys[i]},data:{mastery,reviewSchedule:{create:{reviews:4,step:2,dueAt:now}}}});
   }
   const saved=()=>db.word.findMany({where:{normalized:{in:repeatKeys}},include:{reviewSchedule:true},orderBy:{normalized:'asc'}});
   const beforeReplay=await saved();
   const reordered={...input,text:[repeatKeys[2].toUpperCase(),repeatKeys[1],repeatKeys[0],repeatKeys[0].toUpperCase()].join('\n')};
   const again=await previewKnownWords(db,reordered);
   assert.equal(again.id,fresh.id);
   assert.equal(again.alreadyImported,true);
   assert.equal(again.duplicates,1);
   const replay=await applyKnownWords(db,{...reordered,id:again.id,confirmed:true});
   assert.deepEqual(replay,{id:fresh.id,replayed:true,created:0,promoted:0,unchanged:3});
   assert.deepEqual(await saved(),beforeReplay);
   assert.deepEqual([again.create,again.promote,again.unchanged],[replay.created,replay.promoted,replay.unchanged]);
  }
  // A spelling correction must not transfer an old attempt to a different headword.
  {
   const fields={meaning:'测试',part:'n.',example:'',phonetic:''};
   const {id}=await controller.createWord({...fields,text:'zzspellingtypo',mastery:'NEW'});
   const bank=await controller.create({name:'Synthetic spelling corrections'});
   await controller.addMember(bank.id,{wordId:id});
   const edit=(spelling:string)=>controller.editWord(id,{...fields,spelling});
   assert.equal((await edit('zzspellingfixed')).normalized,'zzspellingfixed');
   await controller.practiceAttempt({id:randomUUID(),wordId:id,kind:'choice',correct:false});
   await assert.rejects(()=>edit('zzotherword'),/学习记录/);
   assert.equal((await edit('  ZZSpellingFixed ')).normalized,'zzspellingfixed');
   assert.equal(await db.bankWord.count({where:{bankId:bank.id,wordId:id}}),1);
   assert.equal(await db.practiceAttempt.count({where:{wordId:id,correct:false}}),1);
  }
  console.log('Verified synthetic frequency, dictionary protection, corpus, breadth, known words, reading radar, growth snapshots and curation preview/save on isolated PostgreSQL.');
 }finally{await db.$disconnect()}
}
void verify().catch(e=>{console.error(e);process.exitCode=1});

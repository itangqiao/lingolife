import {BadRequestException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {dailyBudget} from './breadth-plan';
import {poolCandidates,readingRelated,readingPoolBatch} from './breadth-pool-rules';
import {retentionEvidence} from './breadth-retention';
import {recallEvidence} from '../../shared/recall-evidence';
import {readingEvidenceKey,readingSampleEvidence,potentialReadingCoverage,readingSampleLimit,readingCharacterLimit,type ReadingSample} from './breadth-reading-evidence';
import {tokenize} from '../vocabulary/words/vocabulary-milestones';
export async function readBreadthPool(db:PrismaClient,input:{filter?:unknown;page?:unknown}={},now=new Date()){
 const filter=input.filter??'all',page=Number(input.page??1);
 if(typeof filter!=='string'||!['all','reading','ready','depth','missing','cooling','retention','crossReading','readingRelated','recallRisk','delayedRecall'].includes(filter)||!Number.isSafeInteger(page)||page<1||page>1000)throw new BadRequestException('无效词汇池筛选');
 const cutoff=new Date(now.getTime()-30*86400000);
 return db.$transaction(async tx=>{
  const [words,snapshot,encounters,history,documents,attempts]=await Promise.all([
   tx.word.findMany({select:{id:true,text:true,normalized:true,meaning:true,part:true,mastery:true,breadthState:{select:{dueAt:true}},personalSenses:{where:{archivedAt:null},select:{mastery:true,meaning:true,fingerprint:true,collocations:{where:{archivedAt:null,mastery:'NEW'},select:{meaning:true,senseFingerprint:true}}}}}}),
   tx.vocabularyFrequencySnapshot.findFirst({where:{unit:'lemma',sourceKey:'lingevo-oanc-written'},orderBy:[{importedAt:'desc'},{id:'asc'}],select:{id:true,entries:{where:{rank:{lte:10000}},select:{lexemeKey:true,rank:true}}}}),
   tx.vocabularyEncounter.groupBy({by:['wordId'],where:{kind:{in:['reading_lookup','story_lookup']},createdAt:{gte:cutoff,lte:now}},_count:{_all:true},_max:{createdAt:true}}),
   tx.wordBreadthDecision.findMany({where:{createdAt:{gte:cutoff,lte:now}},select:{wordId:true,action:true,before:true,after:true,createdAt:true}}),
   tx.$queryRaw<ReadingSample[]>`SELECT id, CASE WHEN char_length(text) <= ${readingCharacterLimit} THEN text ELSE NULL END AS text FROM "ReadingDocument" WHERE "updatedAt" <= ${now} ORDER BY "updatedAt" DESC, id ASC LIMIT ${readingSampleLimit}`,
   tx.practiceAttempt.findMany({where:{kind:'review',createdAt:{gte:new Date(now.getTime()-90*86400000),lte:now}},select:{id:true,wordId:true,kind:true,correct:true,createdAt:true}})
  ]);
  const rank=new Map((snapshot?.entries??[]).map(e=>[e.lexemeKey,e.rank])),lookups=new Map(encounters.map(e=>[e.wordId,e._count._all]));
  const budget=dailyBudget(history,now),retention=retentionEvidence(history,encounters.map(e=>({wordId:e.wordId,count:e._count._all,latestAt:e._max.createdAt})),now);
  const recall=recallEvidence(attempts,now);
  const reading=readingSampleEvidence(documents,new Set(words.filter(w=>w.mastery==='NEW').map(w=>readingEvidenceKey(w.normalized))),tokenize);
  const rows=poolCandidates(words.map(w=>({id:w.id,text:w.text,mastery:w.mastery,meaning:w.meaning,part:w.part,dueAt:w.breadthState?.dueAt??null,rank:rank.get(w.normalized)??null,lookups:lookups.get(w.id)??0,retention:retention(w),recall:recall(w.id),readingKey:readingEvidenceKey(w.normalized),reading:reading.evidence.get(readingEvidenceKey(w.normalized))??{documents:0,positions:0},pendingSenses:w.personalSenses.filter(s=>s.mastery==='NEW'&&s.meaning.trim()).length,pendingCollocations:w.personalSenses.reduce((n,s)=>n+s.collocations.filter(c=>c.senseFingerprint===s.fingerprint&&c.meaning.trim()).length,0)})),budget.handled,now);
  const ready=rows.filter(w=>w.state==='ready'||w.state==='due');
  const selected=rows.filter(w=>filter==='all'||filter==='readingRelated'&&readingRelated(w)||filter==='reading'&&w.lookups>0||filter==='ready'&&(w.state==='ready'||w.state==='due')||filter==='depth'&&(w.pendingSenses+w.pendingCollocations>0)||filter==='missing'&&w.state==='missing'||filter==='cooling'&&w.state==='cooling'||filter==='retention'&&w.retention.flagged||filter==='crossReading'&&w.reading.documents>=2||filter==='recallRisk'&&w.recall.flagged||filter==='delayedRecall'&&w.recall.delayedSuccesses>0);
  const recommended=ready.slice(0,Math.min(100,budget.left));
  const readingBatch=readingPoolBatch(rows,budget.left);
  return {readingRecommendation:{eligible:readingBatch.eligible,ids:readingBatch.rows.map(w=>w.id),potential:potentialReadingCoverage(readingBatch.rows,reading.scope.tokens)},readingScope:reading.scope,readingPotential:potentialReadingCoverage(recommended,reading.scope.tokens),asOf:now,snapshotId:snapshot?.id??null,budget:budget.budget,processed:budget.handled.size,left:budget.left,summary:{recallRisk:rows.filter(w=>w.recall.flagged).length,recallRepeatedMiss:rows.filter(w=>w.recall.repeatMiss).length,delayedRecall:rows.filter(w=>w.recall.delayedSuccesses>0).length,recallObserved:rows.filter(w=>w.recall.days>0).length,crossReading:rows.filter(w=>w.reading.documents>=2).length,retention:rows.filter(w=>w.retention.flagged).length,returnedNew:rows.filter(w=>w.retention.returnedNew).length,repeatDefer:rows.filter(w=>w.retention.repeatDefer).length,repeatLookup:rows.filter(w=>w.retention.repeatLookup).length,lookupAfterPromotion:rows.filter(w=>w.retention.lookupAfterPromotion).length,total:rows.length,reading:rows.filter(w=>w.lookups>0).length,ready:ready.length,due:rows.filter(w=>w.state==='due').length,depth:rows.filter(w=>w.pendingSenses+w.pendingCollocations>0).length,missing:rows.filter(w=>w.state==='missing').length,cooling:rows.filter(w=>w.state==='cooling').length},total:selected.length,items:selected.slice((page-1)*30,page*30),recommendedIds:recommended.map(w=>w.id)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

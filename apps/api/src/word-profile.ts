import {NotFoundException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {transferKinds,type TransferObservation} from './vocabulary-transfer';
import {profileKnowledge,profileEvidence} from './word-profile-rules';
import {wordGapActions} from './word-gap-actions';
export async function readWordProfile(db:PrismaClient,id:string,now=new Date()){
 const createdAt={gte:new Date(now.getTime()-90*86400000),lte:now};
 return db.$transaction(async tx=>{
  const word=await tx.word.findUnique({where:{id},select:{id:true,text:true,meaning:true,mastery:true,createdAt:true,updatedAt:true,reviewSchedule:{select:{dueAt:true,reviews:true,step:true}},breadthState:{select:{dueAt:true,deferCount:true}},personalSenses:{where:{archivedAt:null},orderBy:{id:'asc'},select:{id:true,fingerprint:true,part:true,meaning:true,example:true,mastery:true,reviewDueAt:true,breadthDueAt:true,collocations:{where:{archivedAt:null},orderBy:{id:'asc'},select:{id:true,senseFingerprint:true,phrase:true,meaning:true,mastery:true,reviewDueAt:true,breadthDueAt:true}}}}}});
  if(!word)throw new NotFoundException('词汇不存在');
  const [encounters,promotions,attempts,recentDecisions]=await Promise.all([
   tx.vocabularyEncounter.groupBy({by:['kind'],where:{wordId:id,kind:{in:transferKinds.slice(0,10)},createdAt},_count:{_all:true},_max:{createdAt:true}}),
   tx.wordBreadthDecision.aggregate({where:{wordId:id,action:'known',before:'NEW',after:'PASSIVE',createdAt},_count:{_all:true},_max:{createdAt:true}}),
   tx.practiceAttempt.findMany({where:{wordId:id,kind:'review',createdAt},select:{id:true,wordId:true,kind:true,correct:true,createdAt:true}}),
   tx.wordBreadthDecision.findMany({where:{wordId:id,createdAt},orderBy:[{createdAt:'desc'},{id:'desc'}],take:10,select:{id:true,action:true,before:true,after:true,createdAt:true,dueAt:true}})
  ]);
  const observations:TransferObservation[]=[...encounters.map(e=>({wordId:id,kind:e.kind,count:e._count._all,last:e._max.createdAt})),{wordId:id,kind:'promotion',count:promotions._count._all,last:promotions._max.createdAt}];
  for(const correct of [true,false]){
   const rows=attempts.filter(a=>a.correct===correct);
   if(rows.length)observations.push({wordId:id,kind:correct?'recall_success':'recall_miss',count:rows.length,last:new Date(rows.reduce((latest,a)=>Math.max(latest,a.createdAt.getTime()),0))});
  }
  const {personalSenses,reviewSchedule,breadthState,...basic}=word;
  const evidence=profileEvidence(basic,observations,attempts,now);
  const gaps=wordGapActions({meaning:basic.meaning,mastery:basic.mastery,reviewDueAt:reviewSchedule?.dueAt??null,recallFlagged:evidence.recall.flagged,recallDays:evidence.recall.days,transferStage:evidence.transfer?.stage??null,senses:personalSenses},now);
  return {word:basic,asOf:now,from:createdAt.gte,knowledge:profileKnowledge(personalSenses),...evidence,reviewSchedule,breadthState,recentDecisions,gaps};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

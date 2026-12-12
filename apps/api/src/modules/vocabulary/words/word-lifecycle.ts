import {NotFoundException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {transferKinds} from './vocabulary-transfer';
import {wordLifecycle,type FirstEvidence,type LifeEvent} from './word-lifecycle-rules';
export async function readWordLifecycle(db:PrismaClient,id:string,now=new Date()){
 const createdAt={lte:now},imports={wordId:id,batch:{createdAt}};
 const contextKinds=['reading_understood','story_understood','story_recall_known'];
 const outputKinds=['chat_used','story_used','life_used'];
 return db.$transaction(async tx=>{
  const word=await tx.word.findUnique({where:{id},select:{id:true,createdAt:true}});
  if(!word)throw new NotFoundException('词汇不存在');
  const [firstImport,promotion,recall,groups,recentImports,recentBreadth,recentEncounters,recentReviews]=await Promise.all([
   tx.knownVocabularyImportEntry.findFirst({where:imports,orderBy:[{batch:{createdAt:'asc'}},{importId:'asc'}],select:{batch:{select:{createdAt:true}}}}),
   tx.wordBreadthDecision.aggregate({where:{wordId:id,action:'known',before:'NEW',after:'PASSIVE',createdAt},_min:{createdAt:true}}),
   tx.practiceAttempt.aggregate({where:{wordId:id,kind:'review',correct:true,createdAt},_min:{createdAt:true}}),
   tx.vocabularyEncounter.groupBy({by:['kind'],where:{wordId:id,kind:{in:[...contextKinds,...outputKinds]},createdAt},_min:{createdAt:true}}),
   tx.knownVocabularyImportEntry.findMany({where:imports,orderBy:[{batch:{createdAt:'desc'}},{importId:'asc'}],take:21,select:{importId:true,before:true,after:true,batch:{select:{createdAt:true,sourceName:true}}}}),
   tx.wordBreadthDecision.findMany({where:{wordId:id,createdAt},orderBy:[{createdAt:'desc'},{id:'asc'}],take:21,select:{id:true,action:true,before:true,after:true,createdAt:true}}),
   tx.vocabularyEncounter.findMany({where:{wordId:id,kind:{in:transferKinds.slice(0,10)},createdAt},orderBy:[{createdAt:'desc'},{kind:'asc'},{id:'asc'}],take:21,select:{id:true,kind:true,createdAt:true}}),
   tx.practiceAttempt.findMany({where:{wordId:id,kind:'review',createdAt},orderBy:[{createdAt:'desc'},{id:'asc'}],take:21,select:{id:true,correct:true,createdAt:true}})
  ]);
  const first:FirstEvidence[]=[{kind:'collected',at:word.createdAt},{kind:'knownImport',at:firstImport?.batch.createdAt??null},{kind:'promotion',at:promotion._min.createdAt},{kind:'recall',at:recall._min.createdAt},...groups.map(g=>({kind:contextKinds.includes(g.kind)?'context' as const:'output' as const,at:g._min.createdAt}))];
  const events:LifeEvent[]=[{id,kind:'collected',at:word.createdAt},...recentImports.map(e=>({id:e.importId,kind:'import',at:e.batch.createdAt,before:e.before,after:e.after,source:e.batch.sourceName})),...recentBreadth.map(e=>({id:e.id,kind:'breadth',at:e.createdAt,before:e.before,after:e.after,source:e.action})),...recentEncounters.map(e=>({id:e.id,kind:'encounter',at:e.createdAt,source:e.kind})),...recentReviews.map(e=>({id:e.id,kind:'review',at:e.createdAt,correct:e.correct}))];
  return {wordId:id,asOf:now,...wordLifecycle(first,events,now)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

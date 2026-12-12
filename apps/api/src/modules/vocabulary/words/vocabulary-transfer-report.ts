import {BadRequestException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {transferKinds,vocabularyTransfer,type TransferObservation} from './vocabulary-transfer';
const filters=['all','needsContext','needsOutput','ordered','noPromotion','recallRisk','multiScene'] as const;
export async function readVocabularyTransfer(db:PrismaClient,input:{filter?:unknown;page?:unknown}={},now=new Date()){
 const filter=input.filter??'all',page=Number(input.page??1);
 if(typeof filter!=='string'||!filters.includes(filter as typeof filters[number])||!Number.isSafeInteger(page)||page<1||page>1000)throw new BadRequestException('无效迁移证据筛选');
 const createdAt={gte:new Date(now.getTime()-90*86400000),lte:now};
 const encounterWhere={kind:{in:transferKinds.slice(0,10)},createdAt};
 const promotionWhere={action:'known',before:'NEW' as const,after:'PASSIVE' as const,createdAt};
 const recallWhere={kind:'review',createdAt};
 return db.$transaction(async tx=>{
  const [words,encounters,promotions,recalls]=await Promise.all([
   tx.word.findMany({where:{OR:[{encounters:{some:encounterWhere}},{breadthDecisions:{some:promotionWhere}},{attempts:{some:recallWhere}}]},select:{id:true,text:true,meaning:true,mastery:true}}),
   tx.vocabularyEncounter.groupBy({by:['wordId','kind'],where:encounterWhere,_count:{_all:true},_max:{createdAt:true}}),
   tx.wordBreadthDecision.groupBy({by:['wordId'],where:promotionWhere,_count:{_all:true},_max:{createdAt:true}}),
   tx.practiceAttempt.groupBy({by:['wordId','correct'],where:recallWhere,_count:{_all:true},_max:{createdAt:true}})
  ]);
  const observations:TransferObservation[]=[
   ...encounters.map(e=>({wordId:e.wordId,kind:e.kind,count:e._count._all,last:e._max.createdAt})),
   ...promotions.map(e=>({wordId:e.wordId,kind:'promotion',count:e._count._all,last:e._max.createdAt})),
   ...recalls.map(e=>({wordId:e.wordId,kind:e.correct?'recall_success':'recall_miss',count:e._count._all,last:e._max.createdAt}))
  ];
  const rows=vocabularyTransfer(words,observations,now);
  const selected=rows.filter(r=>filter==='all'||filter==='recallRisk'&&r.recallRisk||filter==='multiScene'&&r.scenes.length>=2||r.stage===filter);
  return {asOf:now,from:createdAt.gte,total:selected.length,items:selected.slice((page-1)*30,page*30),summary:{observed:rows.length,promoted:rows.filter(r=>r.promotionAt!==null).length,needsContext:rows.filter(r=>r.stage==='needsContext').length,needsOutput:rows.filter(r=>r.stage==='needsOutput').length,ordered:rows.filter(r=>r.stage==='ordered').length,noPromotion:rows.filter(r=>r.stage==='noPromotion').length,multiScene:rows.filter(r=>r.scenes.length>=2).length,recallRisk:rows.filter(r=>r.recallRisk).length}};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

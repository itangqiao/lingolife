import {BadRequestException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {readingPassages} from '../materials/reading-lab-content';
import {passageDigest} from '../materials/reading-lab';
import {parseQueueEvidence,type QueueKey} from './reading-queue-evidence-rules';
import {readPlanVocabulary} from './reading-plan-vocabulary';
type Evidence=QueueKey&{source:'lab'|'story'|'document'|'studio';at:string;seconds:number|null;correct:number|null;total:number|null;tokens?:number;strategy?:string;lookupForms?:number;captureForms?:number;lookupClicks?:number|null};
export async function readQueueEvidence(db:PrismaClient,raw:unknown,now=new Date()){
 return db.$transaction(tx=>readQueueEvidenceTx(tx,raw,now),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function readQueueEvidenceTx(tx:Prisma.TransactionClient,raw:unknown,now:Date){
 let parsed:ReturnType<typeof parseQueueEvidence>;
 try{parsed=parseQueueEvidence(raw,now)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'无效计划')}
 const {items,since}=parsed;
 const labIds=new Set(items.filter(i=>i.kind==='lab').map(i=>i.id)),storyIds=items.filter(i=>i.kind==='story').map(i=>i.id),docIds=items.filter(i=>i.kind==='document').map(i=>i.id);
 const labKeys=readingPassages.filter(p=>labIds.has(p.id)).map(p=>({passageId:p.id,passageDigest:passageDigest(p)}));
  const [labs,chapters,docs,attempts]=await Promise.all([
   labKeys.length?tx.readingLabSession.findMany({where:{OR:labKeys,assessment:false,startedAt:{gte:since},finishedAt:{gt:since,lte:now}},orderBy:[{finishedAt:'desc'},{id:'asc'}],distinct:['passageId'],select:{id:true,passageId:true,startedAt:true,finishedAt:true,readingSeconds:true,correct:true,total:true,tokenCount:true,strategy:true,lookups:true,captures:true}}):[],
   storyIds.length?tx.storyChapter.findMany({where:{id:{in:storyIds}},select:{id:true,level:true,chapterIndex:true}}):[],
   docIds.length?tx.readingDocument.findMany({where:{id:{in:docIds},completedAt:{gt:since,lte:now}},select:{id:true,completedAt:true}}):[],
   docIds.length?tx.studioReadingAttempt.findMany({where:{documentId:{in:docIds},createdAt:{gt:since,lte:now}},orderBy:[{createdAt:'desc'},{id:'asc'}],distinct:['documentId'],select:{documentId:true,createdAt:true,activeSeconds:true,correct:true,total:true,wordCount:true,lookupClicks:true}}):[]
  ]);
  const completions=chapters.length?await tx.storyChapterCompletion.findMany({where:{OR:chapters.map(({level,chapterIndex})=>({level,chapterIndex})),createdAt:{gt:since,lte:now}},select:{level:true,chapterIndex:true,createdAt:true}}):[];
  const records:Evidence[]=[];
  for(const x of labs)if(x.finishedAt)records.push({kind:'lab',id:x.passageId,source:'lab',at:x.finishedAt.toISOString(),seconds:x.readingSeconds,correct:x.correct,total:x.total,tokens:x.tokenCount,strategy:x.strategy,lookupForms:new Set(x.lookups).size,captureForms:new Set(x.captures).size});
  for(const x of chapters){const c=completions.find(c=>c.level===x.level&&c.chapterIndex===x.chapterIndex);if(c)records.push({kind:'story',id:x.id,source:'story',at:c.createdAt.toISOString(),seconds:null,correct:null,total:null})}
  for(const x of docs)if(x.completedAt)records.push({kind:'document',id:x.id,source:'document',at:x.completedAt.toISOString(),seconds:null,correct:null,total:null});
  for(const x of attempts)records.push({kind:'document',id:x.documentId,source:'studio',at:x.createdAt.toISOString(),seconds:x.activeSeconds,correct:x.correct,total:x.total,tokens:x.wordCount,lookupClicks:x.lookupClicks});
  const vocabulary=await readPlanVocabulary(tx,labs,since,now);
  return {asOf:now.toISOString(),vocabulary,items:items.flatMap(i=>{
   const matching=records.filter(r=>r.kind===i.kind&&r.id===i.id).sort((a,b)=>b.at.localeCompare(a.at));
   return matching.length?[matching[0]]:[];
  })};
}

import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createEmptyCard, fsrs, generatorParameters, State, type Card, type Grade } from 'ts-fsrs';
import { matchVocabulary } from '../../../shared/recurrence';
import type { PublishedLevel } from '../../story/story-content';

const scheduler=fsrs(generatorParameters({request_retention:0.9,enable_fuzz:false}));
export const FSRS_VERSION='ts-fsrs@5.2.3';
const json=(card:Card)=>JSON.parse(JSON.stringify(card)) as Prisma.InputJsonObject;
function restore(raw:Prisma.JsonValue):Card{
 const c=raw as unknown as Card;
 return {...c,due:new Date(c.due),last_review:c.last_review?new Date(c.last_review):undefined};
}
export function scheduleSense(card:Card,rating:Grade,now:Date){
 return scheduler.next(card,now,rating).card;
}
export type SenseMemorySnapshot={stability:number;difficulty:number;retrievability:number;elapsedDays:number;scheduledDays:number;reps:number;lapses:number;lastReviewedAt:Date;dueAt:Date};
export function senseMemorySnapshot(raw:Prisma.JsonValue|null,now=new Date()):SenseMemorySnapshot|null{
 if(!raw)return null;
 const card=restore(raw);
 if(card.state===State.New||!card.last_review||!Number.isFinite(card.stability)||card.stability<=0)return null;
 const elapsedDays=Math.max(0,(now.getTime()-card.last_review.getTime())/86400000);
 const retrievability=scheduler.get_retrievability(card,now,false);
 if(!Number.isFinite(retrievability))return null;
 return {stability:card.stability,difficulty:card.difficulty,retrievability,elapsedDays,scheduledDays:card.scheduled_days,reps:card.reps,lapses:card.lapses,lastReviewedAt:card.last_review,dueAt:card.due};
}
type Eligible={senseId:string;text:string;meaning:string;cefr:string|null;chapterId:string;revisionId:string;title:string;context:string};
async function eligibleSenses(db:PrismaClient|Prisma.TransactionClient,level:PublishedLevel){
 const rows=await db.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level},feedback:{some:{OR:[{understood:true},{recall:{not:null}}]}}}},select:{senseId:true,surface:true,sense:{select:{meaning:true,cefr:true}},revision:{select:{id:true,title:true,chapterId:true,payload:true,feedback:{select:{target:true,understood:true,recall:true}},chapter:{select:{chapterIndex:true}}}}},orderBy:[{revision:{chapter:{chapterIndex:'desc'}}},{revisionId:'desc'},{position:'asc'}]});
 const result=new Map<string,Eligible>();
 for(const row of rows){
  if(result.has(row.senseId)||!row.revision.feedback.some(f=>f.target===row.surface&&(f.understood||f.recall!==null)))continue;
  const payload=row.revision.payload as unknown as {scenes:{paragraphs:string[]}[]};
  const paragraph=payload.scenes.flatMap(s=>s.paragraphs).find(p=>matchVocabulary(p,row.surface))||'';
  const context=paragraph.split(/(?<=[.!?])\s+/u).find(p=>matchVocabulary(p,row.surface))||paragraph;
  if(!context)continue;
  result.set(row.senseId,{senseId:row.senseId,text:row.surface,meaning:row.sense.meaning,cefr:row.sense.cefr,chapterId:row.revision.chapterId,revisionId:row.revision.id,title:row.revision.title,context});
 }
 return result;
}
export async function senseDueQueue(db:PrismaClient|Prisma.TransactionClient,level:PublishedLevel,now=new Date()){
 const eligible=await eligibleSenses(db,level);
 const cards=await db.senseReviewCard.findMany({where:{level},select:{senseId:true,dueAt:true,version:true}});
 const byId=new Map(cards.map(c=>[c.senseId,c]));
 const all=[...eligible.values()].map(e=>{const c=byId.get(e.senseId);return {...e,version:c?.version??0,dueAt:c?.dueAt??null,isNew:!c}});
 const scheduled=all.filter(c=>c.dueAt&&c.dueAt<=now).sort((a,b)=>a.dueAt!.getTime()-b.dueAt!.getTime());
 const fresh=all.filter(c=>c.isNew);
 const upcoming=all.filter(c=>c.dueAt&&c.dueAt>now).sort((a,b)=>a.dueAt!.getTime()-b.dueAt!.getTime());
 return {algorithm:FSRS_VERSION,retention:0.9,due:scheduled.length,newCount:fresh.length,upcoming:upcoming.length,nextDueAt:upcoming[0]?.dueAt??null,items:[...scheduled,...fresh].slice(0,10),notice:'每组最多10项，先到期复习，再学习新卡。仅从已有真实理解或回忆反馈的义项生成待复习卡；历史自评不伪造FSRS评分。'};
}
export async function rateSense(db:PrismaClient,level:PublishedLevel,input:{id:string;senseId:string;version:number;rating:number},now=new Date()){
 if(![1,2,3,4].includes(input.rating))throw new BadRequestException('评分必须为1–4');
 try{return await db.$transaction(async tx=>{
  const old=await tx.senseReviewLog.findUnique({where:{id:input.id}});
  if(old){
   if(old.senseId!==input.senseId||old.level!==level||old.rating!==input.rating||old.previousVersion!==input.version)throw new ConflictException('请求标识已用于其他复习');
   return {senseId:old.senseId,version:old.previousVersion+1,dueAt:old.nextDueAt,rating:old.rating};
  }
  const eligible=await eligibleSenses(tx,level);
  if(!eligible.has(input.senseId))throw new BadRequestException('该义项尚无本等级学习反馈');
  const where={senseId_level:{senseId:input.senseId,level}};
  const existing=await tx.senseReviewCard.findUnique({where});
  if((existing?.version??0)!==input.version)throw new ConflictException('复习状态已改变，请重新载入');
  if(existing&&existing.dueAt>now)throw new ConflictException('该义项尚未到期，请重新载入');
  const before=existing?restore(existing.card):createEmptyCard(now);
  const next=scheduleSense(before,input.rating as Grade,now),version=input.version+1;
  await tx.senseReviewCard.upsert({where,create:{senseId:input.senseId,level,card:json(next),dueAt:next.due,version},update:{card:json(next),dueAt:next.due,version}});
  await tx.senseReviewLog.create({data:{id:input.id,senseId:input.senseId,level,rating:input.rating,reviewedAt:now,previousVersion:input.version,nextDueAt:next.due,previousCard:json(before),nextCard:json(next),source:'sense-srs'}});
  return {senseId:input.senseId,version,dueAt:next.due,rating:input.rating};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('复习状态已改变，请重新载入');
  throw e;
 }
}

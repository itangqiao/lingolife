import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createEmptyCard, type Card, type Grade } from 'ts-fsrs';
import { scheduleSense } from '../vocabulary/senses/sense-srs';
import {recognitionOrder} from './collocation-recognition-order';

const json=(card:Card)=>JSON.parse(JSON.stringify(card)) as Prisma.InputJsonObject;
function restore(raw:Prisma.JsonValue):Card{
  const c=raw as unknown as Card;
  return {...c,due:new Date(c.due),last_review:c.last_review?new Date(c.last_review):undefined};
}
export type CollocationRating={id:string;version:number;reviewVersion:number;rating:number};
export function reviewEligible(row:{archivedAt:Date|null;senseFingerprint:string;phrase:string;meaning:string;sense:{fingerprint:string;archivedAt:Date|null}}){
  return !row.archivedAt&&!row.sense.archivedAt&&row.senseFingerprint===row.sense.fingerprint&&!!row.phrase.trim()&&!!row.meaning.trim();
}
export function reviewOrder<T extends {id:string;reviewDueAt:Date|null;createdAt:Date}>(rows:readonly T[],now:Date,limit:number){
  const due=rows.filter(r=>r.reviewDueAt!==null&&r.reviewDueAt<=now).sort((a,b)=>a.reviewDueAt!.getTime()-b.reviewDueAt!.getTime()||a.id.localeCompare(b.id));
  const fresh=rows.filter(r=>r.reviewDueAt===null).sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime()||a.id.localeCompare(b.id));
  const upcoming=rows.filter(r=>r.reviewDueAt!==null&&r.reviewDueAt>now).sort((a,b)=>a.reviewDueAt!.getTime()-b.reviewDueAt!.getTime());
  return {due:due.length,newCount:fresh.length,upcoming:upcoming.length,nextDueAt:upcoming[0]?.reviewDueAt??null,items:[...due,...fresh].slice(0,limit)};
}
export async function collocationReviewQueue(db:PrismaClient,bankId?:string,now=new Date(),limit=10,senseId?:string,recognition=false){
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const rows=await tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null,...(senseId?{id:senseId}:{}),...(bankId?{word:{banks:{some:{bankId}}}}:{})}},select:{id:true,phrase:true,meaning:true,kind:true,sourceText:true,fingerprint:true,version:true,reviewVersion:true,reviewDueAt:true,createdAt:true,archivedAt:true,senseFingerprint:true,sense:{select:{fingerprint:true,archivedAt:true,part:true}}}});
    const eligible=rows.filter(reviewEligible);
    const result=reviewOrder(eligible,now,recognition?eligible.length:limit);
    const history=recognition?await tx.collocationRecognitionRound.findMany({where:{savedAt:{gte:new Date(now.getTime()-7*86400000),lte:now}},orderBy:[{savedAt:'desc'},{id:'asc'}],take:201,select:{id:true,savedAt:true,items:true}}):[];
    const priority=recognition?recognitionOrder(result.items,history.slice(0,200),now,limit):null;
    return {...result,...(priority?{recognition:{ready:priority.ready,reinforce:priority.reinforce,cooling:priority.cooling,historyLimited:history.length>200}}:{}),missingExample:0,items:(priority?.items??result.items).map(r=>({id:r.id,text:r.phrase,meaning:r.meaning,part:r.sense.part,example:r.sourceText??'',version:r.version,reviewVersion:r.reviewVersion,reviewDueAt:r.reviewDueAt}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function rateCollocation(db:PrismaClient,id:string,input:CollocationRating,now=new Date()){
  if(![1,2,3,4].includes(input.rating)||!Number.isInteger(input.version)||input.version<0||!Number.isInteger(input.reviewVersion)||input.reviewVersion<0)throw new BadRequestException('无效复习评分');
  try{return await db.$transaction(async tx=>{
    const link=await tx.wordSenseCollocation.findUnique({where:{id},select:{senseId:true}});
    if(!link)throw new NotFoundException('搭配不存在');
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${link.senseId} FOR UPDATE`;
    const old=await tx.wordSenseCollocationReview.findUnique({where:{id:input.id}});
    if(old){
      if(old.collocationId!==id||old.collocationVersion!==input.version||old.previousVersion!==input.reviewVersion||old.rating!==input.rating)throw new ConflictException('请求标识已用于其他复习');
      return {id,reviewVersion:old.previousVersion+1,dueAt:old.nextDueAt,rating:old.rating};
    }
    const row=await tx.wordSenseCollocation.findUnique({where:{id},include:{sense:{select:{fingerprint:true,archivedAt:true}}}});
    if(!row||!reviewEligible(row)||row.version!==input.version||row.reviewVersion!==input.reviewVersion)throw new ConflictException('搭配或复习状态已变化，请重新载入');
    if(row.reviewDueAt&&row.reviewDueAt>now)throw new ConflictException('搭配尚未到期');
    const before=row.reviewCard?restore(row.reviewCard):createEmptyCard(now),next=scheduleSense(before,input.rating as Grade,now);
    const reviewVersion=input.reviewVersion+1;
    await tx.wordSenseCollocation.update({where:{id},data:{reviewCard:json(next),reviewDueAt:next.due,reviewVersion}});
    await tx.wordSenseCollocationReview.create({data:{id:input.id,collocationId:id,collocationVersion:row.version,collocationFingerprint:row.fingerprint,senseFingerprint:row.senseFingerprint,rating:input.rating,reviewedAt:now,previousVersion:input.reviewVersion,nextDueAt:next.due,previousCard:json(before),nextCard:json(next),phrase:row.phrase,meaning:row.meaning,kind:row.kind,example:row.sourceText??''}});
    return {id,reviewVersion,dueAt:next.due,rating:input.rating};
  })}catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('复习状态已变化，请重新载入');
    throw e;
  }
}

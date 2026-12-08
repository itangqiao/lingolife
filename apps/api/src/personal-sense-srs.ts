import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createEmptyCard, type Card, type Grade } from 'ts-fsrs';
import { scheduleSense } from './sense-srs';

const json=(card:Card)=>JSON.parse(JSON.stringify(card)) as Prisma.InputJsonObject;
function restore(raw:Prisma.JsonValue):Card{
  const c=raw as unknown as Card;
  return {...c,due:new Date(c.due),last_review:c.last_review?new Date(c.last_review):undefined};
}
export type PersonalRating={id:string;version:number;rating:number};
export async function ratePersonalSense(db:PrismaClient,wordId:string,senseId:string,input:PersonalRating,now=new Date()){
  if(![1,2,3,4].includes(input.rating)||!Number.isInteger(input.version)||input.version<0)throw new BadRequestException('无效复习评分');
  try{return await db.$transaction(async tx=>{
    // Serialize ratings against edits and archival of the exact same sense.
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${senseId} AND "wordId" = ${wordId} FOR UPDATE`;
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId}});
    if(!sense)throw new NotFoundException('当前词条的义项不存在');
    const old=await tx.wordSenseReview.findUnique({where:{id:input.id}});
    if(old){
      if(old.senseId!==senseId||old.rating!==input.rating||old.previousVersion!==input.version)throw new ConflictException('请求标识已用于其他复习');
      return {senseId,version:old.previousVersion+1,dueAt:old.nextDueAt,rating:old.rating};
    }
    if(sense.archivedAt)throw new ConflictException('该义项已归档');
    if(sense.reviewVersion!==input.version)throw new ConflictException('义项状态已变化，请重新载入');
    if(!sense.example.trim())throw new BadRequestException('请先填写具体语境例句');
    if(sense.reviewDueAt&&sense.reviewDueAt>now)throw new ConflictException('该义项尚未到期');
    const before=sense.reviewCard?restore(sense.reviewCard):createEmptyCard(now);
    const next=scheduleSense(before,input.rating as Grade,now),version=input.version+1;
    await tx.wordSense.update({where:{id:senseId},data:{reviewCard:json(next),reviewDueAt:next.due,reviewVersion:version}});
    await tx.wordSenseReview.create({data:{id:input.id,senseId,rating:input.rating,reviewedAt:now,previousVersion:input.version,nextDueAt:next.due,previousCard:json(before),nextCard:json(next),part:sense.part,meaning:sense.meaning,example:sense.example}});
    return {senseId,version,dueAt:next.due,rating:input.rating};
  })}catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('复习状态已变化，请重新载入');
    throw e;
  }
}

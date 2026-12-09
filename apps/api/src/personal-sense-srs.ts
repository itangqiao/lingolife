import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createEmptyCard, type Card, type Grade } from 'ts-fsrs';
import { scheduleSense } from './sense-srs';

const json=(card:Card)=>JSON.parse(JSON.stringify(card)) as Prisma.InputJsonObject;
function restore(raw:Prisma.JsonValue):Card{
  const c=raw as unknown as Card;
  return {...c,due:new Date(c.due),last_review:c.last_review?new Date(c.last_review):undefined};
}
export type PersonalRating={id:string;version:number;rating:number;exampleId?:string;example?:string};
type ReviewContext={example:string;exampleId:string|null};
const contextKey=(text:string)=>text.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function selectReviewContext(primary:string,fingerprint:string,examples:readonly {id:string;text:string;senseFingerprint:string;archivedAt:Date|null}[],recent:readonly {example:string}[]):ReviewContext{
  const contexts:ReviewContext[]=[{example:primary,exampleId:null}],seen=new Set([contextKey(primary)]);
  for(const row of examples){
    const key=contextKey(row.text);
    if(row.archivedAt||row.senseFingerprint!==fingerprint||!key||seen.has(key))continue;
    seen.add(key);contexts.push({example:row.text,exampleId:row.id});
  }
  const ranks=new Map<string,number>();
  recent.forEach((row,index)=>{const key=contextKey(row.example);if(!ranks.has(key))ranks.set(key,index)});
  const rank=(row:ReviewContext)=>ranks.get(contextKey(row.example))??Number.POSITIVE_INFINITY;
  return contexts.sort((a,b)=>rank(a)===rank(b)?0:rank(a)>rank(b)?-1:1)[0];
}
export function validateReviewSnapshot(input:PersonalRating,example:string){
  if((input.exampleId!==undefined&&input.example===undefined)||(input.example!==undefined&&input.example!==example))throw new ConflictException('复习语境已变化，请重新载入');
}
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
      validateReviewSnapshot(input,old.example);
      return {senseId,version:old.previousVersion+1,dueAt:old.nextDueAt,rating:old.rating};
    }
    if(sense.archivedAt)throw new ConflictException('该义项已归档');
    if(sense.reviewVersion!==input.version)throw new ConflictException('义项状态已变化，请重新载入');
    if(!sense.example.trim())throw new BadRequestException('请先填写具体语境例句');
    if(sense.reviewDueAt&&sense.reviewDueAt>now)throw new ConflictException('该义项尚未到期');
    let example=sense.example;
    if(input.exampleId!==undefined){
      const context=await tx.wordSenseExample.findFirst({where:{id:input.exampleId,senseId,senseFingerprint:sense.fingerprint,archivedAt:null},select:{text:true}});
      if(!context||!context.text.trim())throw new ConflictException('复习语境已归档或修改，请重新载入');
      example=context.text;
    }
    validateReviewSnapshot(input,example);
    const before=sense.reviewCard?restore(sense.reviewCard):createEmptyCard(now);
    const next=scheduleSense(before,input.rating as Grade,now),version=input.version+1;
    await tx.wordSense.update({where:{id:senseId},data:{reviewCard:json(next),reviewDueAt:next.due,reviewVersion:version}});
    await tx.wordSenseReview.create({data:{id:input.id,senseId,rating:input.rating,reviewedAt:now,previousVersion:input.version,nextDueAt:next.due,previousCard:json(before),nextCard:json(next),part:sense.part,meaning:sense.meaning,example}});
    return {senseId,version,dueAt:next.due,rating:input.rating};
  })}catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('复习状态已变化，请重新载入');
    throw e;
  }
}

export async function personalSenseQueue(db:PrismaClient,bankId?:string,now=new Date(),limit=10,senseId?:string){
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const scope:Prisma.WordSenseWhereInput={archivedAt:null,...(senseId?{id:senseId}:{}),...(bankId?{word:{banks:{some:{bankId}}}}:{})};
    const eligible:Prisma.WordSenseWhereInput={...scope,example:{not:''}};
    const scheduled:Prisma.WordSenseWhereInput={...eligible,reviewDueAt:{lte:now}};
    const fresh:Prisma.WordSenseWhereInput={...eligible,reviewDueAt:null};
    const future:Prisma.WordSenseWhereInput={...eligible,reviewDueAt:{gt:now}};
    const select={id:true,wordId:true,part:true,meaning:true,example:true,fingerprint:true,mastery:true,reviewDueAt:true,reviewVersion:true,word:{select:{text:true}},examples:{where:{archivedAt:null},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,text:true,senseFingerprint:true,archivedAt:true}},reviewLogs:{orderBy:[{reviewedAt:'desc'},{id:'desc'}],take:100,select:{example:true}}} satisfies Prisma.WordSenseSelect;
    const [due,newCount,upcoming,missingExample,itemsDue,firstFuture]=await Promise.all([
      tx.wordSense.count({where:scheduled}),tx.wordSense.count({where:fresh}),tx.wordSense.count({where:future}),
      tx.wordSense.count({where:{...scope,example:''}}),
      tx.wordSense.findMany({where:scheduled,select,orderBy:[{reviewDueAt:'asc'},{id:'asc'}],take:limit}),
      tx.wordSense.findFirst({where:future,select:{reviewDueAt:true},orderBy:{reviewDueAt:'asc'}})
    ]);
    const itemsNew=itemsDue.length<limit?await tx.wordSense.findMany({where:fresh,select,orderBy:[{createdAt:'asc'},{id:'asc'}],take:limit-itemsDue.length}):[];
    return {due,newCount,upcoming,missingExample,nextDueAt:firstFuture?.reviewDueAt??null,items:[...itemsDue,...itemsNew].map(({word,examples,reviewLogs,fingerprint,...item})=>({...item,...selectReviewContext(item.example,fingerprint,examples,reviewLogs),text:word.text}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}

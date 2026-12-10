import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {Database} from './routes';
import {initialReview,parseReview,reviewKey,reviewUpdate,sameReview,type Review} from './studio-review-rules';
function validate<T>(fn:()=>T):T{try{return fn()}catch(e){throw new BadRequestException(e instanceof Error?e.message:'审核参数无效')}}
async function assertTarget(tx:Prisma.TransactionClient,key:string){
 const i=key.indexOf(':'),kind=key.slice(0,i),id=key.slice(i+1);
 const found=kind==='story'?await tx.storyRevision.findUnique({where:{id},select:{id:true}}):kind==='exercise'?await tx.studioExerciseRevision.findUnique({where:{id},select:{id:true}}):kind==='reading'?await tx.studioReadingPublication.findUnique({where:{documentId:id},select:{documentId:true}}):await tx.senseCurationBatch.findUnique({where:{id},select:{id:true}});
 if(!found)throw new NotFoundException('审核对象不存在，请刷新目录');
}
export async function lookupReviews(db:Database,raw:unknown){
 if(!raw||typeof raw!=='object'||!Array.isArray((raw as {keys?:unknown}).keys))throw new BadRequestException('需要审核对象列表');
 const keys=(raw as {keys:unknown[]}).keys;
 if(keys.length>1000)throw new BadRequestException('单次最多读取1000个对象');
 return db.studioContentReview.findMany({where:{targetKey:{in:validate(()=>[...new Set(keys.map(reviewKey))])}}});
}
export async function reviewHistory(db:Database,key:unknown,before?:string){
 const targetKey=validate(()=>reviewKey(key)),cursor=before===undefined?undefined:Number(before);
 if(cursor!==undefined&&(!Number.isSafeInteger(cursor)||cursor<1))throw new BadRequestException('审核历史游标无效');
 const rows=await db.studioContentReviewEvent.findMany({where:{targetKey,...(cursor===undefined?{}:{version:{lt:cursor}})},orderBy:{version:'desc'},take:31});
 return {items:rows.slice(0,30),nextBefore:rows.length>30?rows[29].version:null};
}
export async function saveReview(db:Database,raw:unknown){
 const input=validate(()=>reviewUpdate(raw));
 try{return await db.$transaction(async tx=>{
  await assertTarget(tx,input.key);
  const prior=await tx.studioContentReview.findUnique({where:{targetKey:input.key}});
  if((prior?.version??0)!==input.expectedVersion)throw new ConflictException('审核记录已更新，请重新读取');
  const base:Review=prior?{status:prior.status as Review['status'],priority:prior.priority as Review['priority'],tags:prior.tags,checks:prior.checks as Review['checks'],note:prior.note}:initialReview();
  const next=validate(()=>parseReview(input.review,base));
  if(sameReview(base,next))return prior;
  const version=input.expectedVersion+1;
  const saved=await tx.studioContentReview.upsert({where:{targetKey:input.key},create:{targetKey:input.key,version,...next},update:{version,...next}});
  await tx.studioContentReviewEvent.create({data:{targetKey:input.key,version,...next}});
  return saved;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('审核记录已更新，请重新读取');throw e}
}

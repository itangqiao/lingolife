import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import type {Database} from '../../infrastructure/database';
import {initialReview,parseReview,reviewKey,reviewUpdate,sameReview,priorities,type Priority,type Review} from './studio-review-rules';
function validate<T>(fn:()=>T):T{try{return fn()}catch(e){throw new BadRequestException(e instanceof Error?e.message:'审核参数无效')}}
function writeConflict(e:unknown){
 return e instanceof Prisma.PrismaClientKnownRequestError&&(
  ['P2002','P2034'].includes(e.code)||(e.code==='P2010'&&['40001','40P01'].includes(String(e.meta?.code)))
 );
}
async function assertTarget(tx:Prisma.TransactionClient,key:string,lock=true){
 const i=key.indexOf(':'),kind=key.slice(0,i),id=key.slice(i+1);
 let found:{id?:string;documentId?:string}|null=null;
 if(kind==='story')found=await tx.storyRevision.findUnique({where:{id},select:{id:true}});
 else if(kind==='exercise')found=await tx.studioExerciseRevision.findUnique({where:{id},select:{id:true}});
 else if(kind==='reading'){
  found=await tx.studioReadingPublication.findUnique({where:{documentId:id},select:{documentId:true}});
  if(!found){
   const draft=await tx.readingDocument.findUnique({where:{id},select:{id:true,generation:true,studioContent:{select:{documentId:true}}}});
   const generation=draft?.generation;
   if(draft?.studioContent===null&&generation&&typeof generation==='object'&&!Array.isArray(generation)&&(generation as Record<string,unknown>).kind==='reading-lab-draft')found={documentId:draft.id};
  }
 }else if(kind==='interactive'){
  const match=key.match(/^interactive:world-event:(.+):(\d+)$/);
  if(!match)throw new NotFoundException('互动内容审核对象无效');
  const assetId=match[1],version=Number(match[2]);
  if(!Number.isSafeInteger(version)||version<1||version>2147483647||String(version)!==match[2])throw new BadRequestException('世界事件审核版本无效');
  // Lock the actual row publication updates. Serializable races abort as P2034;
  // a priority-only batch also needs this lock because it never updates the revision.
  if(lock)await tx.$queryRaw`SELECT id FROM "StudioInteractiveAssetRevision"
   WHERE "assetType"='world-event' AND "assetId"=${assetId} AND version=${version} FOR UPDATE`;
  const revision=await tx.studioInteractiveAssetRevision.findUnique({
   where:{assetType_assetId_version:{assetType:'world-event',assetId,version}},
   select:{id:true,isBaseline:true,status:true,publishedAt:true}
  });
  if(!revision)throw new NotFoundException('审核对象不存在，请刷新目录');
  if(revision.isBaseline||revision.status==='published'||revision.publishedAt!==null)
   throw new ConflictException('基线和已发布版本不可修改审核，请创建新草稿');
  const latest=await tx.studioInteractiveAssetRevision.findFirst({where:{assetType:'world-event',assetId},orderBy:{version:'desc'},select:{version:true}});
  if(latest?.version!==version)throw new ConflictException('只能审核最新世界事件草稿，请刷新');
  found=revision;
 }else found=await tx.senseCurationBatch.findUnique({where:{id},select:{id:true}});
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
  const interactive=input.key.match(/^interactive:world-event:(.+):(\d+)$/);
  if(interactive){
   const revisionVersion=Number(interactive[2]);
   const status=next.status==='approved'?'approved':next.status==='in_review'?'in-review':next.status==='changes_requested'?'revision-requested':'draft';
   await tx.studioInteractiveAssetRevision.update({where:{assetType_assetId_version:{assetType:'world-event',assetId:interactive[1],version:revisionVersion}},data:{status}});
  }
  return saved;
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}
 catch(e){if(writeConflict(e))throw new ConflictException('审核记录已更新，请重新读取');throw e}
}

type BatchTarget={key:string;expectedVersion:number};
function parsePriorityBatch(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('批量参数无效');
 const x=raw as {targets?:unknown;priority?:unknown;token?:unknown;confirmed?:unknown};
 if(!Array.isArray(x.targets)||x.targets.length<1||x.targets.length>25)throw Error('请选择 1–25 条审核记录');
 if(!priorities.includes(x.priority as Priority))throw Error('优先级无效');
 const targets:BatchTarget[]=x.targets.map(t=>{const v=reviewUpdate(t);return {key:v.key,expectedVersion:v.expectedVersion}});
 if(new Set(targets.map(t=>t.key)).size!==targets.length)throw Error('审核对象重复');
 targets.sort((a,b)=>a.key.localeCompare(b.key));
 return {targets,priority:x.priority as Priority,token:x.token,confirmed:x.confirmed};
}
async function preparePriorityBatch(tx:Prisma.TransactionClient,input:ReturnType<typeof parsePriorityBatch>,lock:boolean){
 const items=[];
 for(const target of input.targets){
  await assertTarget(tx,target.key,lock);
  const prior=await tx.studioContentReview.findUnique({where:{targetKey:target.key}});
  if((prior?.version??0)!==target.expectedVersion)throw new ConflictException('批量审核版本已变化，请刷新后重新选择');
  const base:Review=prior?{status:prior.status as Review['status'],priority:prior.priority as Review['priority'],tags:prior.tags,checks:prior.checks as Review['checks'],note:prior.note}:initialReview();
  const next=validate(()=>parseReview({...base,priority:input.priority},base));
  items.push({...target,base,next,changed:!sameReview(base,next)});
 }
 const token=createHash('sha256').update(JSON.stringify(items)).digest('hex');
 return {items,token};
}
export async function previewPriorityBatch(db:PrismaClient,raw:unknown){
 const input=validate(()=>parsePriorityBatch(raw));
 return db.$transaction(async tx=>{
  const plan=await preparePriorityBatch(tx,input,false);
  return {token:plan.token,items:plan.items.map(x=>({key:x.key,expectedVersion:x.expectedVersion,from:x.base.priority,to:x.next.priority,changed:x.changed})),changed:plan.items.filter(x=>x.changed).length};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
}
export async function executePriorityBatch(db:PrismaClient,raw:unknown){
 const input=validate(()=>parsePriorityBatch(raw));
 if(input.confirmed!==true||typeof input.token!=='string'||!/^[a-f0-9]{64}$/.test(input.token))throw new BadRequestException('请先预览并确认批量修改');
 try{return await db.$transaction(async tx=>{
  const plan=await preparePriorityBatch(tx,input,true);
  if(plan.token!==input.token)throw new ConflictException('批量预览已变化，请重新预览');
  const saved=[];
  for(const x of plan.items){
   if(!x.changed)continue;
   const version=x.expectedVersion+1;
   saved.push(await tx.studioContentReview.upsert({where:{targetKey:x.key},create:{targetKey:x.key,version,...x.next},update:{version,...x.next}}));
   await tx.studioContentReviewEvent.create({data:{targetKey:x.key,version,...x.next}});
  }
  return {changed:saved.length,items:saved};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}
 catch(e){if(writeConflict(e))throw new ConflictException('批量审核版本已变化，请刷新后重新选择');throw e}
}

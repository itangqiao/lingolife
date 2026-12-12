import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {createHash} from 'node:crypto';
import type {Database} from '../../../infrastructure/database';
import {reviewStudioCandidate,type Candidate} from '../reading/studio-reading-candidate';
import {libraryLevels,type CreationLevel} from '../catalog/studio-library-snapshot';

export function parseExerciseCandidate(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('练习候选参数无效');
 const input=raw as {assetId?:unknown;level?:unknown;raw?:unknown;expectedVersion?:unknown};
 if(typeof input.assetId!=='string'||!input.assetId.trim()||input.assetId.length>100||typeof input.raw!=='string'||!libraryLevels.includes(input.level as CreationLevel)||typeof input.expectedVersion!=='number'||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<0)throw new BadRequestException('练习候选参数无效');
 const result=reviewStudioCandidate(input.raw,'exercise',input.level as CreationLevel);
 if(!result.candidate)throw new BadRequestException(result.issues);
 const candidate=result.candidate;
 return {assetId:input.assetId,candidate,expectedVersion:input.expectedVersion,digest:createHash('sha256').update(JSON.stringify(candidate)).digest('hex')};
}
export function parseExercisePublish(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('发布参数无效');
 const input=raw as {version?:unknown;confirmed?:unknown};
 if(typeof input.version!=='number'||!Number.isSafeInteger(input.version)||input.version<1||input.confirmed!==true)throw new BadRequestException('需要有效版本及人工确认');
 return input.version;
}
export function readExerciseCandidate(raw:unknown,level:string):Candidate{
 const result=reviewStudioCandidate(JSON.stringify(raw)??'','exercise',level as CreationLevel);
 if(!result.candidate)throw new ConflictException('练习版本内容无效');
 return result.candidate;
}
export function publicExercise(candidate:Candidate){
 return {title:candidate.title,level:candidate.level,questions:candidate.questions.map(q=>({prompt:q.prompt,options:q.options}))};
}
export function gradeExercise(candidate:Candidate,raw:unknown){
 if(!Array.isArray(raw)||raw.length!==candidate.questions.length||raw.some((v,i)=>!Number.isInteger(v)||v<0||v>=candidate.questions[i].options.length))throw new BadRequestException('请提交全部有效答案');
 const results=candidate.questions.map((q,i)=>({correct:raw[i]===q.answer,answer:q.answer,explanation:q.explanation}));
 return {correct:results.filter(r=>r.correct).length,total:results.length,results};
}
const revisionSelect={id:true,assetId:true,version:true,digest:true,title:true,level:true,createdAt:true,publishedAt:true} satisfies Prisma.StudioExerciseRevisionSelect;
export async function exerciseRevisions(db:Database,assetId:string){
 if(!assetId.trim()||assetId.length>100)throw new BadRequestException('候选标识无效');
 return db.studioExerciseRevision.findMany({where:{assetId},orderBy:{version:'desc'},take:50,select:revisionSelect});
}
export async function saveExerciseRevision(db:Database,raw:unknown){
 const input=parseExerciseCandidate(raw);
 try{
  return await db.$transaction(async tx=>{
   const latest=await tx.studioExerciseRevision.findFirst({where:{assetId:input.assetId},orderBy:{version:'desc'},select:revisionSelect});
   if(latest?.digest===input.digest)return {...latest,unchanged:true};
   if((latest?.version??0)!==input.expectedVersion)throw new ConflictException('候选已有更新版本，请重新读取');
   const row=await tx.studioExerciseRevision.create({data:{assetId:input.assetId,version:input.expectedVersion+1,digest:input.digest,title:input.candidate.title,level:input.candidate.level,candidate:JSON.parse(JSON.stringify(input.candidate)) as Prisma.InputJsonValue},select:revisionSelect});
   return {...row,unchanged:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('候选已有更新版本，请重新读取');
  throw e;
 }
}
export async function publishExerciseRevision(db:Database,assetId:string,raw:unknown){
 const version=parseExercisePublish(raw);
 try{
  return await db.$transaction(async tx=>{
   const latest=await tx.studioExerciseRevision.findFirst({where:{assetId},orderBy:{version:'desc'}});
   if(!latest||latest.version!==version)throw new ConflictException('仅允许发布当前最新草稿，请重新读取');
   readExerciseCandidate(latest.candidate,latest.level);
   if(latest.publishedAt)return {...latest,unchanged:true};
   return {...await tx.studioExerciseRevision.update({where:{id:latest.id},data:{publishedAt:new Date()},select:revisionSelect}),unchanged:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')throw new ConflictException('候选已有更新版本，请重新读取');
  throw e;
 }
}
export async function publishedExercise(db:Database,id:string){
 const row=await db.studioExerciseRevision.findFirst({where:{id,publishedAt:{not:null}}});
 if(!row)throw new NotFoundException('已发布练习不存在');
 return {row,candidate:readExerciseCandidate(row.candidate,row.level)};
}

// A retry uses the same attempt ID and the same immutable revision/answers.
export function parseExerciseAttempt(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('答题参数无效');
 const input=raw as {id?:unknown;answers?:unknown};
 if(typeof input.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.id)||!Array.isArray(input.answers)||input.answers.length<2||input.answers.length>30||input.answers.some(a=>!Number.isInteger(a)||a<0||a>4))throw new BadRequestException('需要有效答题标识及完整答案');
 return {id:input.id,answers:input.answers as number[]};
}
export function matchesExerciseAttempt(prior:{revisionId:string;answers:number[]},revisionId:string,answers:number[]){
 return prior.revisionId===revisionId&&prior.answers.length===answers.length&&prior.answers.every((a,i)=>a===answers[i]);
}
export async function saveExerciseAttempt(db:Database,revisionId:string,raw:unknown){
 const input=parseExerciseAttempt(raw),{candidate}=await publishedExercise(db,revisionId);
 const grade=gradeExercise(candidate,input.answers);
 const check=(prior:{id:string;revisionId:string;answers:number[];createdAt:Date})=>{
  if(!matchesExerciseAttempt(prior,revisionId,input.answers))throw new ConflictException('答题标识已用于不同答案或版本');
  return {...grade,id:prior.id,createdAt:prior.createdAt};
 };
 const existing=await db.studioExerciseAttempt.findUnique({where:{id:input.id}});
 if(existing)return check(existing);
 try{const row=await db.studioExerciseAttempt.create({data:{id:input.id,revisionId,answers:input.answers,correct:grade.correct,total:grade.total}});return check(row)}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002'){const prior=await db.studioExerciseAttempt.findUnique({where:{id:input.id}});if(prior)return check(prior)}throw e}
}
export async function exerciseAttemptHistory(db:Database,revisionId:string){
 await publishedExercise(db,revisionId);
 const where={revisionId};
 const [recent,summary]=await db.$transaction([
  db.studioExerciseAttempt.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],take:20,select:{id:true,correct:true,total:true,createdAt:true}}),
  db.studioExerciseAttempt.aggregate({where,_count:{_all:true},_max:{correct:true}})
 ]);
 return {recent,count:summary._count._all,best:summary._max.correct};
}

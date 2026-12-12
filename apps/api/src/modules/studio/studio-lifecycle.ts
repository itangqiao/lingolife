import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {decodeRevision,revisionInclude} from '../story/story-store';
export const states=['draft','in-review','revision-requested','approved','archived'] as const;
export type ReviewState=typeof states[number];
export type LifecycleStatus=ReviewState|'published'|'historical-published'|'historical-draft';
const transitions:Record<ReviewState,readonly ReviewState[]>={draft:['in-review','archived'],'in-review':['approved','revision-requested','archived'],'revision-requested':['in-review','archived'],approved:['revision-requested','archived'],archived:['draft']};
export function canTransition(from:ReviewState,to:ReviewState){return transitions[from].includes(to)}
export function lifecycleStatus(row:{id:string;publishedAt:Date|null;reviewWorkflow?:{state:string}|null},latestId:string,publishedId:string|null):LifecycleStatus{
 if(row.publishedAt)return row.id===publishedId?'published':'historical-published';
 if(row.reviewWorkflow?.state==='archived')return 'archived';
 if(row.id!==latestId)return 'historical-draft';
 const state=row.reviewWorkflow?.state;
 return states.includes(state as ReviewState)?state as ReviewState:'draft';
}
export function parseTransition(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('审核参数无效');
 const x=raw as Record<string,unknown>;
 if(typeof x.revisionId!=='string'||!x.revisionId.trim()||x.revisionId.length>250||!states.includes(x.state as ReviewState)||!Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<0||typeof x.note!=='string'||x.note.length>2000||x.confirmed!==true)throw new BadRequestException('需要版本、有效状态、审核备注及人工确认');
 const state=x.state as ReviewState,note=x.note.trim();
 if((state==='revision-requested'||state==='archived'||state==='approved')&&!note)throw new BadRequestException('批准、退修和归档需要备注');
 return {revisionId:x.revisionId,state,note,expectedVersion:Number(x.expectedVersion)};
}
const select={id:true,version:true,title:true,zh:true,words:true,createdAt:true,publishedAt:true,reviewWorkflow:{select:{state:true,version:true,note:true,updatedAt:true}}} satisfies Prisma.StoryRevisionSelect;
export async function lifecycleCatalog(db:PrismaClient){
 const chapters=await db.storyChapter.findMany({orderBy:[{level:'asc'},{chapterIndex:'asc'}],take:501,select:{id:true,level:true,chapterIndex:true,revisions:{orderBy:{version:'desc'},take:1,select},_count:{select:{revisions:true}}}});
 const items=chapters.slice(0,500).flatMap(c=>{const r=c.revisions[0];return r?[{id:c.id,level:c.level,index:c.chapterIndex,revisionCount:c._count.revisions,latest:{...r,status:lifecycleStatus(r,r.id,r.publishedAt?r.id:null)}}]:[]});
 return {items,limited:chapters.length>500};
}
export async function lifecycleDetail(db:PrismaClient,chapterId:string){
 return db.$transaction(async tx=>{
  const c=await tx.storyChapter.findUnique({where:{id:chapterId},select:{id:true,level:true,revisions:{orderBy:{version:'desc'},take:201,select}}});
  if(!c||!c.revisions.length)throw new NotFoundException('章节尚无版本');
  const latest=c.revisions[0],published=await tx.storyRevision.findFirst({where:{chapterId,publishedAt:{not:null}},orderBy:{version:'desc'},select:{id:true,version:true,publishedAt:true}});
  const events=await tx.studioStoryReviewEvent.findMany({where:{revision:{chapterId}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:101,select:{id:true,revisionId:true,version:true,fromState:true,toState:true,note:true,createdAt:true}});
  return {id:c.id,level:c.level,latestId:latest.id,published,versions:c.revisions.slice(0,200).map(r=>({...r,status:lifecycleStatus(r,latest.id,published?.id??null)})),limited:c.revisions.length>200,events:events.slice(0,100),eventsLimited:events.length>100};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
}
export async function transitionStoryReview(db:PrismaClient,chapterId:string,raw:unknown){
 const input=parseTransition(raw);
 try{return await db.$transaction(async tx=>{
  const latest=await tx.storyRevision.findFirst({where:{chapterId},orderBy:{version:'desc'},select});
  if(!latest||latest.id!==input.revisionId||latest.publishedAt)throw new ConflictException('仅允许更新最新未发布版本的审核状态，请刷新');
  const from=(latest.reviewWorkflow?.state??'draft') as ReviewState,version=latest.reviewWorkflow?.version??0;
  if(version!==input.expectedVersion)throw new ConflictException('审核状态已更新，请刷新');
  if(!states.includes(from)||!canTransition(from,input.state))throw new BadRequestException('当前状态不支持该操作');
  const nextVersion=version+1;
  await tx.studioStoryReview.upsert({where:{revisionId:latest.id},create:{revisionId:latest.id,state:input.state,version:nextVersion,note:input.note},update:{state:input.state,version:nextVersion,note:input.note}});
  await tx.studioStoryReviewEvent.create({data:{revisionId:latest.id,version:nextVersion,fromState:from,toState:input.state,note:input.note}});
  return {revisionId:latest.id,state:input.state,version:nextVersion};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('审核状态或章节版本已更新，请刷新');throw e}
}
const fields=['title','zh','topic','scenes','targets','question','options','correct','prompt','reference','choices','recalls'] as const;
function canonical(v:unknown):unknown{
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b)).map(([k,value])=>[k,canonical(value)]));
 return v;
}
export function compareContent(before:Record<string,unknown>,after:Record<string,unknown>){
 return fields.flatMap(field=>{
  const a=JSON.stringify(canonical(before[field]??null),null,2),b=JSON.stringify(canonical(after[field]??null),null,2);
  return a===b?[]:[{field,before:a,after:b}];
 });
}
export async function compareStoryVersions(db:PrismaClient,chapterId:string,from:unknown,to:unknown){
 if(typeof from!=='string'||typeof to!=='string'||!from||!to||from===to||from.length>250||to.length>250)throw new BadRequestException('请选择同一章节的两个不同版本');
 const rows=await db.storyRevision.findMany({where:{chapterId,id:{in:[from,to]}},include:revisionInclude});
 const a=rows.find(r=>r.id===from),b=rows.find(r=>r.id===to);
 if(!a||!b)throw new NotFoundException('版本不存在或不属于当前章节');
 return {from:{id:a.id,version:a.version,words:a.words},to:{id:b.id,version:b.version,words:b.words},changes:compareContent({...decodeRevision(a)},{...decodeRevision(b)})};
}

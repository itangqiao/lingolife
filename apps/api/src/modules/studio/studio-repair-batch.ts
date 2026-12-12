import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {revisionInclude} from '../story/story-store';
import {isPublishedLevel} from '../story/story-seasons';
export type RepairInput={chapterId:string;revisionId:string};
export type RepairTarget={position:number;text:string;meaning:string;senseId:string};
export type RepairRow=RepairInput&{title:string;level:string;version:number|null;changes:RepairTarget[];reason:string};
export function parseBatchInput(raw:unknown):RepairInput[]{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('批量操作参数无效');
 const items=(raw as {items?:unknown}).items;
 if(!Array.isArray(items)||items.length<1||items.length>20)throw new BadRequestException('每批需要 1–20 个章节');
 const parsed:RepairInput[]=items.map(item=>{
  if(!item||typeof item!=='object'||typeof item.chapterId!=='string'||typeof item.revisionId!=='string'||!item.chapterId.trim()||!item.revisionId.trim()||item.chapterId.length>200||item.revisionId.length>250)throw new BadRequestException('章节版本标识无效');
  return {chapterId:item.chapterId,revisionId:item.revisionId};
 });
 if(new Set(parsed.map(x=>x.chapterId)).size!==parsed.length)throw new BadRequestException('同一章节只能选择一次');
 return parsed.sort((a,b)=>a.chapterId.localeCompare(b.chapterId));
}
export function repairTargets(targets:readonly {position:number;surface:string;senseId:string;kind:string;sense:{meaning:string}}[],seen:ReadonlySet<string>):RepairTarget[]{
 return targets.filter(t=>t.kind==='review'&&!seen.has(t.senseId)).map(t=>({position:t.position,text:t.surface,meaning:t.sense.meaning,senseId:t.senseId})).sort((a,b)=>a.position-b.position);
}
export function planToken(rows:readonly RepairRow[]){
 return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
export async function inspectRepair(tx:Prisma.TransactionClient,input:RepairInput){
 const identity=await tx.storyChapter.findUnique({where:{id:input.chapterId},include:{revisions:{orderBy:{version:'desc'},take:1,include:revisionInclude}}});
 const r=identity?.revisions[0];
 const row:RepairRow={...input,title:r?.title??input.chapterId,level:identity?.level??'',version:r?.version??null,changes:[],reason:''};
 if(!identity||!isPublishedLevel(identity.level)||!r){row.reason='章节不存在';return {row,revision:null}}
 if(r.id!==input.revisionId||!r.publishedAt){row.reason='存在更新版本或未发布草稿';return {row,revision:null}}
 const earlier=await tx.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level:identity.level,chapterIndex:{lt:identity.chapterIndex}}}},select:{senseId:true}});
 row.changes=repairTargets(r.targets,new Set(earlier.map(t=>t.senseId)));
 if(!row.changes.length)row.reason='历史发布版本已有复现依据，无需修复';
 return {row,revision:r};
}
export async function publishInspectedRepair(tx:Prisma.TransactionClient,inspection:Awaited<ReturnType<typeof inspectRepair>>){
 const {row,revision:r}=inspection;
 if(!r||row.reason||!row.changes.length)throw new ConflictException('章节无法修复，请重新预览');
 const id=row.chapterId+':v'+(r.version+1),positions=new Set(row.changes.map(t=>t.position));
 await tx.storyRevision.create({data:{id,chapterId:row.chapterId,version:r.version+1,title:r.title,zh:r.zh,topic:r.topic,words:r.words,payload:r.payload as Prisma.InputJsonValue,publishedAt:new Date()}});
 await tx.storyRevisionTarget.createMany({data:r.targets.map(t=>({revisionId:id,position:t.position,senseId:t.senseId,surface:t.surface,kind:positions.has(t.position)?'new':t.kind}))});
 return {chapterId:row.chapterId,revisionId:id,changed:row.changes.map(t=>({text:t.text,meaning:t.meaning,senseId:t.senseId})),action:'published' as const};
}
export async function previewRepairBatch(db:PrismaClient,raw:unknown){
 const items=parseBatchInput(raw);
 return db.$transaction(async tx=>{
  const rows:RepairRow[]=[];for(const item of items)rows.push((await inspectRepair(tx,item)).row);
  return {rows,token:planToken(rows),eligible:rows.filter(r=>!r.reason&&r.changes.length).length};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function executeRepairBatch(db:PrismaClient,raw:unknown){
 const items=parseBatchInput(raw),x=raw as {token?:unknown;confirmed?:unknown};
 if(x.confirmed!==true||typeof x.token!=='string'||!/^[a-f0-9]{64}$/.test(x.token))throw new BadRequestException('需要预览令牌和人工确认');
 const token=x.token;
 try{return await db.$transaction(async tx=>{
  const previous=await tx.studioRepairBatch.findUnique({where:{token}});
  if(previous){
   const recorded=parseBatchInput({items:previous.plan});
   if(JSON.stringify(recorded)!==JSON.stringify(items))throw new ConflictException('批次令牌与选择不匹配');
   return {id:previous.id,results:previous.results,unchanged:true};
  }
  const inspections=[] as Awaited<ReturnType<typeof inspectRepair>>[];
  for(const item of items)inspections.push(await inspectRepair(tx,item));
  const rows=inspections.map(i=>i.row);
  if(planToken(rows)!==token)throw new ConflictException('预览已变化，请重新检查');
  const results=[];
  for(const i of inspections){if(i.row.reason)continue;results.push(await publishInspectedRepair(tx,i))}
  if(!results.length)throw new BadRequestException('没有符合条件的章节');
  const batch=await tx.studioRepairBatch.create({data:{token,plan:JSON.parse(JSON.stringify(rows)) as Prisma.InputJsonValue,results:JSON.parse(JSON.stringify(results)) as Prisma.InputJsonValue}});
  return {id:batch.id,results,unchanged:false};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000})}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('章节或批次已更新，请刷新后重新预览');throw e}
}
export async function repairBatchHistory(db:PrismaClient,page:unknown){
 const n=typeof page==='string'&&/^\d+$/.test(page)?Number(page):1;
 const current=Number.isSafeInteger(n)?Math.max(1,Math.min(10000,n)):1;
 const [total,items]=await db.$transaction([db.studioRepairBatch.count(),db.studioRepairBatch.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(current-1)*20,take:20,select:{id:true,createdAt:true,plan:true,results:true}})]);
 return {page:current,total,items};
}

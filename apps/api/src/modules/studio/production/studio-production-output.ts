import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {type Suggestion} from './studio-production';
export function parseOutput(raw:unknown){
 const x=raw as Record<string,unknown>|null;
 if(!x||x.confirmed!==true||typeof x.revisionId!=='string'||!x.revisionId.trim()||x.revisionId.length>250||typeof x.note!=='string'||!x.note.trim()||x.note.length>2000||!Number.isSafeInteger(x.expectedVersion)||Number(x.expectedVersion)<1)throw new BadRequestException('请选择已保存的版本，填写关联理由并确认');
 return {revisionId:x.revisionId,note:x.note.trim(),expectedVersion:Number(x.expectedVersion)};
}
type RevisionScope={chapterId:string;level:string;lexemeKeys:string[]};
export function checkOutputScope(snapshot:Suggestion,revision:RevisionScope,wordLexemeKey?:string|null){
 if(snapshot.kind==='review'&&snapshot.target.id!==revision.chapterId)return '审核任务只能关联对应章节的版本';
 if(snapshot.kind==='coverage'&&snapshot.level!==revision.level)return '等级分布任务需要对应等级的章节';
 if(snapshot.kind==='recurrence'&&(!wordLexemeKey||!revision.lexemeKeys.includes(wordLexemeKey)))return '复现任务需要在故事目标中引用对应共享词条，请先核对具体义项';
 return '';
}
export async function attachStoryOutput(db:PrismaClient,id:string,raw:unknown){
 const input=parseOutput(raw);
 if(!/^[a-f0-9]{64}$/.test(id))throw new BadRequestException('任务 ID 无效');
 try{return await db.$transaction(async tx=>{
  const task=await tx.studioProductionTask.findUnique({where:{id}});
  if(!task)throw new NotFoundException('任务不存在');
  const old=await tx.studioProductionStoryOutput.findUnique({where:{taskId_revisionId:{taskId:id,revisionId:input.revisionId}}});
  if(old)return {taskId:id,revisionId:old.revisionId,unchanged:true};
  if(task.version!==input.expectedVersion||!['planned','in-progress'].includes(task.state))throw new ConflictException('任务状态或版本已更新，请重新选择进行中的任务');
  const revision=await tx.storyRevision.findUnique({where:{id:input.revisionId},select:{id:true,chapterId:true,chapter:{select:{level:true}},targets:{select:{sense:{select:{lexemeKey:true}}}},reviewWorkflow:{select:{state:true}},publishedAt:true}});
  if(!revision)throw new NotFoundException('故事版本不存在');
  if(!revision.publishedAt&&revision.reviewWorkflow?.state==='archived')throw new ConflictException('请恢复已归档草稿或选择其他版本');
  const snapshot=task.snapshot as unknown as Suggestion;
  const word=snapshot.kind==='recurrence'?await tx.word.findUnique({where:{id:snapshot.target.id},select:{lexemeKey:true}}):null;
  const reason=checkOutputScope(snapshot,{chapterId:revision.chapterId,level:revision.chapter.level,lexemeKeys:revision.targets.map(t=>t.sense.lexemeKey)},word?.lexemeKey);
  if(reason)throw new BadRequestException(reason);
  if(await tx.studioProductionStoryOutput.count({where:{taskId:id}})>=30)throw new BadRequestException('每项任务最多关联 30 个故事版本');
  await tx.studioProductionStoryOutput.create({data:{taskId:id,revisionId:revision.id,note:input.note}});
  const updated=await tx.studioProductionTask.updateMany({where:{id,version:task.version,state:task.state},data:{version:{increment:1}}});
  if(updated.count!==1)throw new ConflictException('任务已更新，请刷新');
  return {taskId:id,revisionId:revision.id,unchanged:false};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('关联记录或任务已更新，请刷新');throw e}
}

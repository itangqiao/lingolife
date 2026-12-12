import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { matchVocabulary } from '../../../shared/recurrence';
import { normalizeStoryTerm } from '../../story/story-forms';
import type { PublishedLevel } from '../../story/story-content';

type Row={senseId:string;surface:string;sense:{meaning:string};revision:{id:string;title:string;chapterId:string;payload:unknown;targets:{surface:string}[];feedback:{target:string;understood:boolean;recall:string|null}[]}};
export function buildUsageExercise(row:Row){
 const payload=row.revision.payload as {scenes:{paragraphs:string[]}[]};
 const text=payload.scenes.flatMap(s=>s.paragraphs).flatMap(p=>p.split(/(?<=[.!?])\s+/u)).find(s=>matchVocabulary(s,row.surface));
 if(!text)return null;
 // Only exact single-occurrence source reconstruction. Skip ambiguous offsets and incomplete blanks.
 const esc=row.surface.replace(/[.*+?^$()|[\]\\{}]/g,'\\$&');
 const re=new RegExp('(?<![\\p{L}\\p{N}_])'+esc+'(?![\\p{L}\\p{N}_])','giu');
 const matches=[...text.matchAll(re)];
 if(matches.length!==1)return null;
 const hit=matches[0],answer=hit[0];
 const distractors=[...new Map(row.revision.targets.filter(t=>normalizeStoryTerm(t.surface)!==normalizeStoryTerm(answer)).map(t=>[normalizeStoryTerm(t.surface),t.surface])).values()].slice(0,2);
 if(distractors.length!==2)return null;
 const options=[answer,...distractors].sort((a,b)=>createHash('sha256').update(row.senseId+'|'+a).digest('hex').localeCompare(createHash('sha256').update(row.senseId+'|'+b).digest('hex')));
 return {senseId:row.senseId,revisionId:row.revision.id,chapterId:row.revision.chapterId,title:row.revision.title,text:row.surface,meaning:row.sense.meaning,blank:text.slice(0,hit.index)+'____'+text.slice(hit.index+answer.length),context:text,options,answer};
}
async function exercises(db:PrismaClient|Prisma.TransactionClient,level:PublishedLevel){
 const rows=await db.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level},feedback:{some:{OR:[{understood:true},{recall:{not:null}}]}}}},select:{senseId:true,surface:true,sense:{select:{meaning:true}},revision:{select:{id:true,title:true,chapterId:true,payload:true,targets:{select:{surface:true},orderBy:{position:'asc'}},feedback:{select:{target:true,understood:true,recall:true}}}}},orderBy:[{revisionId:'desc'},{position:'asc'}]});
 return rows.filter(r=>r.revision.feedback.some(f=>f.target===r.surface&&(f.understood||f.recall!==null))).flatMap(r=>{const item=buildUsageExercise(r);return item?[item]:[]});
}
export async function usageQueue(db:PrismaClient|Prisma.TransactionClient,level:PublishedLevel){
 const rows=await exercises(db,level);
 const previous=await db.senseUsageAttempt.findMany({where:{level},orderBy:{createdAt:'desc'},select:{senseId:true,kind:true,correct:true,selfAssessment:true,createdAt:true}});
 const last=new Map<string,typeof previous[number]>(),choices=new Map<string,typeof previous[number]>(),expressions=new Map<string,typeof previous[number]>();for(const p of previous){if(!last.has(p.senseId))last.set(p.senseId,p);const byKind=p.kind==='choice'?choices:expressions;if(!byKind.has(p.senseId))byKind.set(p.senseId,p)}
 const unique=[...new Map(rows.reverse().map(r=>[r.senseId,r])).values()];
 const score=(id:string)=>{const c=choices.get(id),e=expressions.get(id);return c?.correct===false||e?.selfAssessment==='uncertain'?3:!c||!e?2:e.selfAssessment==='assisted'?2:1};
 const items=unique.sort((a,b)=>score(b.senseId)-score(a.senseId)||(last.get(a.senseId)?.createdAt.getTime()??0)-(last.get(b.senseId)?.createdAt.getTime()??0)).slice(0,5).map(({answer,context,text,meaning,...rest})=>({...rest,meaning}));
 return {items,available:unique.length,choiceAttempts:previous.filter(p=>p.kind==='choice').length,choiceCorrect:previous.filter(p=>p.kind==='choice'&&p.correct).length,expressionAttempts:previous.filter(p=>p.kind==='expression').length,independentExpressions:previous.filter(p=>p.kind==='expression'&&p.selfAssessment==='independent').length,notice:'每组最多5个真实故事义项。选词题仅判断能否还原原句；英文表达由本人核对，不自动评分或修改星级、FSRS。'};
}
type Input={id:string;senseId:string;revisionId:string;kind:'choice'|'expression';answer:string;selfAssessment?:string};
export async function submitUsage(db:PrismaClient,level:PublishedLevel,input:Input){
 const answer=input.answer.trim();
 if(!answer||answer.length>2000||!['choice','expression'].includes(input.kind))throw new BadRequestException('答案无效');
 if(input.kind==='choice'&&input.selfAssessment!==undefined)throw new BadRequestException('选择题无需自评');
 if(input.kind==='expression'&&(!['independent','assisted','uncertain'].includes(input.selfAssessment||'')||!/[A-Za-z]/.test(answer)))throw new BadRequestException('请填写英文表达和自评');
 try{return await db.$transaction(async tx=>{
  const old=await tx.senseUsageAttempt.findUnique({where:{id:input.id}});
  if(old&&(old.level!==level||old.senseId!==input.senseId||old.revisionId!==input.revisionId||old.kind!==input.kind||old.answer!==answer||old.selfAssessment!==(input.selfAssessment??null)))throw new ConflictException('请求标识已使用');
  const item=(await exercises(tx,level)).find(e=>e.senseId===input.senseId&&e.revisionId===input.revisionId);
  if(!item)throw new BadRequestException('该语境尚无学习记录或练习已不可用');
  if(input.kind==='choice'&&!item.options.includes(answer))throw new BadRequestException('请选择给定选项');
  const correct=input.kind==='choice'?answer===item.answer:null;
  const targetPresent=input.kind==='expression'?matchVocabulary(answer,item.text):null;
  const result=old??await tx.senseUsageAttempt.create({data:{id:input.id,level,senseId:input.senseId,revisionId:input.revisionId,kind:input.kind,answer,correct,targetPresent,selfAssessment:input.selfAssessment??null}});
  return {id:result.id,correct:result.correct,targetPresent:result.targetPresent,selfAssessment:result.selfAssessment,context:item.context,meaning:item.meaning,text:item.text,notice:input.kind==='choice'?'依据原句判定选词，不评估其他表达是否合理。':'仅检测原词形是否出现；词形变化可能漏检。语法、语义及主动运用能力仍需自评。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试同一请求');throw e}
}

import type { PrismaClient, Prisma } from '@prisma/client';
import type { PublishedLevel } from './story-content';
import { levelRules } from './story-seasons';

export type CompletionSignal={chapterIndex:number;correct:boolean;difficulty:string;revisionId:string|null};
export type TargetSignal={revisionId:string;target:string;lookedUp:boolean;understood:boolean;recall:string|null};
type Mode='insufficient'|'consolidate'|'steady'|'stretch';
export function adaptivePlan(level:PublishedLevel,completions:CompletionSignal[],feedback:TargetSignal[]){
 const recent=[...completions].sort((a,b)=>b.chapterIndex-a.chapterIndex).slice(0,5);
 const revisions=new Set(recent.flatMap(c=>c.revisionId?[c.revisionId]:[]));
 const signals=feedback.filter(f=>revisions.has(f.revisionId));
 const recalls=signals.filter(f=>f.recall==='known'||f.recall==='missed');
 const missed=recalls.filter(f=>f.recall==='missed');
 const correct=recent.filter(c=>c.correct).length,hard=recent.filter(c=>c.difficulty==='hard').length,easy=recent.filter(c=>c.difficulty==='easy').length;
 const pct=(n:number,d:number)=>d?Math.round(n*100/d):null;
 const accuracy=pct(correct,recent.length),recallRate=pct(recalls.length-missed.length,recalls.length);
 const lookupHeavy=recent.filter(c=>c.revisionId&&signals.filter(f=>f.revisionId===c.revisionId&&f.lookedUp&&!f.understood).length>=3).length;
 const rule=levelRules[level],reasons:string[]=[];
 let mode:Mode='insufficient';
 if(recent.length<2){reasons.push('同等级已完成章节不足2章，暂按标准难度学习。')}
 else if(hard>=2||accuracy!<60||(recalls.length>=4&&recallRate!<60)||(lookupHeavy>=2&&correct<recent.length)){
  mode='consolidate';if(hard>=2)reasons.push('近期至少两章自评偏难。');if(accuracy!<60)reasons.push('近期理解题正确率低于60%。');if(recalls.length>=4&&recallRate!<60)reasons.push('至少4项回忆反馈中，自评记得比例低于60%。');if(lookupHeavy>=2&&correct<recent.length)reasons.push('至少两章各有3项查词后未提交理解自评，且有理解题错误。');
 }else if(recent.length>=3&&correct===recent.length&&easy>=2&&hard===0&&lookupHeavy===0&&recalls.length>=4&&recallRate!>=80){
  mode='stretch';reasons.push('至少3章理解题均正确，至少2章自评偏简单，且至少4项回忆反馈中自评记得比例达到80%。');
 }else{mode='steady';reasons.push('现有反馈适合维持当前等级的标准学习节奏。')}
 const index=mode==='consolidate'?0:mode==='stretch'?2:1;
 const wordSpan=rule.maxWords-rule.minWords,targetSpan=rule.maxTargets-rule.minTargets;
 const wordRange:[number,number]=mode==='consolidate'?[rule.minWords,rule.minWords+Math.floor(wordSpan*.5)]:mode==='stretch'?[rule.minWords+Math.floor(wordSpan*.5),rule.maxWords]:[rule.minWords,rule.maxWords];
 const targetRange:[number,number]=mode==='consolidate'?[rule.minTargets,rule.minTargets+Math.floor(targetSpan*.5)]:mode==='stretch'?[rule.minTargets+Math.floor(targetSpan*.5),rule.maxTargets]:[rule.minTargets,rule.maxTargets];
 return {level,mode,chapters:recent.length,correct,accuracy,hard,easy,recallCount:recalls.length,recallRate,missedCount:missed.length,lookupHeavy,lookupTargets:signals.filter(f=>f.lookedUp).length,feedbackTargets:signals.length,focusLimit:rule.focus[index],recallLimit:Math.min(rule.focus[index],({A2:[2,3,4],B1:[3,4,5],B2:[4,5,6]}[level])[index]),wordRange,targetRange,reasons,notice:'基于最近最多5章已完成记录与对应版本的目标词反馈。回忆为自评，查词为去重目标词数；没有记录的项目保持未知。等级保持不变。'};
}
export type AdaptivePlan=ReturnType<typeof adaptivePlan>;
export async function readAdaptivePlan(db:PrismaClient|import('@prisma/client').Prisma.TransactionClient,level:PublishedLevel,beforeIndex?:number){
 const completions=await db.storyChapterCompletion.findMany({where:{level,...(beforeIndex===undefined?{}:{chapterIndex:{lt:beforeIndex}})},orderBy:{chapterIndex:'desc'},take:5,select:{chapterIndex:true,correct:true,difficulty:true,revisionId:true}});
 const ids=completions.flatMap(c=>c.revisionId?[c.revisionId]:[]);
 const feedback=ids.length?await db.storyTargetFeedback.findMany({where:{revisionId:{in:ids}},select:{revisionId:true,target:true,lookedUp:true,understood:true,recall:true}}):[];
 const latest=new Map<string,string>();
 for(const c of completions)for(const f of feedback.filter(f=>f.revisionId===c.revisionId))if(f.recall&&!latest.has(f.target))latest.set(f.target,f.recall);
 return {plan:adaptivePlan(level,completions,feedback),missedTerms:[...latest].filter(([,r])=>r==='missed').map(([term])=>term)};
}
export async function persistTargetFeedback(tx:Prisma.TransactionClient,revisionId:string,target:string,kind:string){
 const recall=kind==='story_recall_known'?'known':kind==='story_recall_missed'?'missed':null;
 const lookedUp=kind==='story_lookup'||kind==='story_understood';
 const understood=kind==='story_understood';
 await tx.storyTargetFeedback.upsert({where:{revisionId_target:{revisionId,target}},create:{revisionId,target,lookedUp,understood,recall},update:{...(lookedUp?{lookedUp:true}:{}),...(understood?{understood:true}:{}),...(recall?{recall}:{})}});
}

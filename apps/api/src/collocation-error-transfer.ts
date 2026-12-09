import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { matchTransferRules,distinctTransferQuestions,transferRules } from './collocation-error-transfer-content';
import { summarizeErrorTransfer } from './collocation-error-transfer-diagnostics';
import { summarizeProductionRuleEvidence } from './collocation-production-rule-evidence';

const cap=500;
export async function issueErrorTransfer(db:PrismaClient,bankId?:string,senseId?:string,category?:string,ruleId?:string){
 if(ruleId&&!transferRules.some(r=>r.id===ruleId))throw new BadRequestException('无效知识点');
 return db.$transaction(async tx=>{
  if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
  if(senseId&&!await tx.wordSense.findUnique({where:{id:senseId},select:{id:true}}))throw new NotFoundException('义项不存在');
  const scope:Prisma.WordSenseCollocationFeedbackWhereInput={quiz:{mode:'production',answeredAt:{not:null},response:{not:null},collocation:{...(senseId?{senseId}:{}),...(bankId?{sense:{word:{banks:{some:{bankId}}}}}:{})}}};
  const sources=await tx.wordSenseCollocationFeedback.findMany({where:scope,orderBy:[{createdAt:'desc'},{quizId:'desc'}],take:cap+1,select:{quizId:true,feedback:true,quiz:{select:{response:true}}}});
  const byRule=new Map<string,{sourceId:string;original:string;corrected:string}[]>();
  for(const source of sources.slice(0,cap)){
   const original=source.quiz.response??'';
   const value=source.feedback as {corrected?:unknown};
   for(const rule of matchTransferRules(source.feedback,original)){
    if((category&&rule.category!==category)||(ruleId&&rule.id!==ruleId))continue;
    const group=byRule.get(rule.id)??[];
    group.push({sourceId:source.quizId,original,corrected:typeof value?.corrected==='string'?value.corrected:''});byRule.set(rule.id,group);
   }
  }
  const prior=await tx.wordSenseErrorTransfer.findMany({where:{ruleId:{in:[...byRule.keys()]},answeredAt:{not:null},source:scope},orderBy:[{answeredAt:'desc'},{id:'desc'}],select:{ruleId:true,questionId:true,correct:true,answeredAt:true}});
  const latest=new Map<string,typeof prior[number]>(),used=new Map<string,number>();
  for(const p of prior){if(!latest.has(p.ruleId))latest.set(p.ruleId,p);const k=p.ruleId+'/'+p.questionId;if(!used.has(k))used.set(k,p.answeredAt?.getTime()??0)}
  const rank=(id:string)=>latest.get(id)?.correct===false?0:latest.has(id)?2:1;
  const ordered=[...byRule.entries()].sort((a,b)=>rank(a[0])-rank(b[0])||b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const items=[];
  for(const [id,group] of ordered){
   const rule=transferRules.find(r=>r.id===id)!;
   // Choose a different sentence from every matched source in this bounded sample.
   const choices=rule.questions.filter(q=>group.every(s=>distinctTransferQuestions({...rule,questions:[q]},s.original,s.corrected).length));
   choices.sort((a,b)=>(used.get(id+'/'+a.id)??-1)-(used.get(id+'/'+b.id)??-1));
   const q=choices[0];if(!q)continue;
   const saved=await tx.wordSenseErrorTransfer.create({data:{id:randomUUID(),sourceQuizId:group[0].sourceId,ruleId:id,ruleLabel:rule.label,category:rule.category,level:rule.level,questionId:q.id,prompt:q.prompt,options:q.options,answerIndex:q.correct,explanation:q.explanation,sourceCount:group.length}});
   items.push({id:saved.id,prompt:saved.prompt,options:q.options,level:rule.level,sourceCount:group.length,seen:used.has(id+'/'+q.id)});
   if(items.length>=6)break;
  }
  return {items,scanned:Math.min(sources.length,cap),limited:sources.length>cap,matchedRules:byRule.size};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function answerErrorTransfer(db:PrismaClient,id:string,selected:number){
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "WordSenseErrorTransfer" WHERE id = ${id} FOR UPDATE`;
  const row=await tx.wordSenseErrorTransfer.findUnique({where:{id}});
  if(!row)throw new NotFoundException('迁移题不存在');
  if(!Number.isInteger(selected)||selected<0||!Array.isArray(row.options)||selected>=row.options.length)throw new BadRequestException('无效选项');
  if(row.selected!==null&&row.selected!==selected)throw new ConflictException('此题已提交，请使用原选项重试');
  const correct=selected===row.answerIndex;
  if(row.selected===null)await tx.wordSenseErrorTransfer.update({where:{id},data:{selected,correct,answeredAt:new Date()}});
  return {correct,answerIndex:row.answerIndex,explanation:row.explanation,ruleLabel:row.ruleLabel};
 });
}

export async function readErrorTransferReport(db:PrismaClient,bankId?:string,senseId?:string){
 return db.$transaction(async tx=>{
  if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
  if(senseId&&!await tx.wordSense.findUnique({where:{id:senseId},select:{id:true}}))throw new NotFoundException('义项不存在');
  const where:Prisma.WordSenseErrorTransferWhereInput={answeredAt:{not:null},correct:{not:null},source:{quiz:{collocation:{...(senseId?{senseId}:{}),...(bankId?{sense:{word:{banks:{some:{bankId}}}}}:{})}}}};
  const feedbackScope:Prisma.WordSenseCollocationFeedbackWhereInput={quiz:{mode:'production',answeredAt:{not:null},response:{not:null},collocation:{...(senseId?{senseId}:{}),...(bankId?{sense:{word:{banks:{some:{bankId}}}}}:{})}}};
  const [rows,feedback]=await Promise.all([
   tx.wordSenseErrorTransfer.findMany({where,select:{id:true,ruleId:true,ruleLabel:true,category:true,level:true,questionId:true,correct:true,answeredAt:true}}),
   tx.wordSenseCollocationFeedback.findMany({where:feedbackScope,orderBy:[{createdAt:'desc'},{quizId:'desc'}],take:cap+1,select:{quizId:true,feedback:true,quiz:{select:{response:true,answeredAt:true}},revision:{select:{response:true,recheck:true,recheckedAt:true}}}})
  ]);
  return {...summarizeErrorTransfer(rows),production:{...summarizeProductionRuleEvidence(feedback.slice(0,cap)),limited:feedback.length>cap},asOf:new Date()};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

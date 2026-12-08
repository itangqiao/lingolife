import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { transferQuestions, type TransferQuestion } from './core-transfer-content';
import type { PublishedLevel } from './story-content';
export type TransferAttempt={id:string;questionId:string;level:string;selected:number;correct:boolean;createdAt:Date};
function validHistory(rows:TransferAttempt[]){
 const valid=rows.filter(r=>transferQuestions.some(q=>q.id===r.questionId&&q.level===r.level&&Number.isInteger(r.selected)&&r.selected>=0&&r.selected<q.options.length&&r.correct===(q.correct===r.selected)));
 const distinct=[...new Map(valid.map(r=>[r.id,r])).values()];
 return distinct.sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
}
function publicQuestion(q:TransferQuestion){
 return {id:q.id,domain:q.domain,sentence:q.sentence,options:q.options};
}
export function transferEvidence(rows:TransferAttempt[]){
 const history=validHistory(rows);
 return transferQuestions.map(q=>{
  const attempts=history.filter(r=>r.questionId===q.id);
  return {questionId:q.id,itemId:q.itemId,unitId:q.unitId,level:q.level,domain:q.domain,attempts:attempts.length,correct:attempts.filter(r=>r.correct).length,latestCorrect:attempts[0]?.correct??null,lastAttempt:attempts[0]?.createdAt.toISOString()??null};
 });
}
export function planTransfer(level:PublishedLevel,rows:TransferAttempt[]){
 const evidence=transferEvidence(rows).filter(e=>e.level===level);
 const byId=new Map(evidence.map(e=>[e.questionId,e]));
 const priority=(q:TransferQuestion)=>{const e=byId.get(q.id)!;return e.latestCorrect===false?0:e.latestCorrect===null?1:2};
 const pool=transferQuestions.filter(q=>q.level===level).sort((a,b)=>priority(a)-priority(b)||(byId.get(a.id)!.lastAttempt||'').localeCompare(byId.get(b.id)!.lastAttempt||'')||a.id.localeCompare(b.id));
 const selected:TransferQuestion[]=[];
 // Prefer one question per target expression, then fill any remaining slots.
 for(const q of pool)if(selected.length<4&&!selected.some(s=>s.itemId===q.itemId))selected.push(q);
 for(const q of pool)if(selected.length<4&&!selected.includes(q))selected.push(q);
 return {questions:selected.map(publicQuestion),summary:{total:evidence.length,attempted:evidence.filter(e=>e.attempts>0).length,correct:evidence.filter(e=>e.latestCorrect===true).length,missed:evidence.filter(e=>e.latestCorrect===false).length,attempts:evidence.reduce((n,e)=>n+e.attempts,0)},notice:'优先最近答错、尚未练习，再复现已答对的场景。每轮最多四题，成绩仅代表对应场景选择题。'};
}
export async function transferCatalog(db:PrismaClient,level:PublishedLevel){
 return planTransfer(level,await db.coreTransferAttempt.findMany({where:{level}}));
}
export async function submitTransfer(db:PrismaClient,level:PublishedLevel,input:{id:string;questionId:string;selected:number}){
 const q=transferQuestions.find(q=>q.id===input.questionId&&q.level===level);
 if(!q||!Number.isInteger(input.selected)||input.selected<0||input.selected>=q.options.length)throw new BadRequestException('无效的迁移练习或答案');
 const correct=input.selected===q.correct;
 const data={id:input.id,questionId:q.id,level,selected:input.selected,correct};
 try{
  // A retry with the same UUID returns the original result. A conflicting UUID is rejected.
  await db.coreTransferAttempt.createMany({data:[data],skipDuplicates:true});
  const saved=await db.coreTransferAttempt.findUniqueOrThrow({where:{id:input.id}});
  if(saved.questionId!==q.id||saved.level!==level||saved.selected!==input.selected||saved.correct!==correct)throw new ConflictException('练习编号冲突');
  return {id:saved.id,questionId:q.id,selected:saved.selected,correct:saved.correct,answer:q.options[q.correct],phrase:q.phrase,meaning:q.meaning,headword:q.headword,sources:q.sources,translation:q.translation,why:q.why};
 }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试同一答案');throw e}
}

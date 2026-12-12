import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {grammarFor,type GrammarLesson} from './spiral-grammar';
type Attempt={id:string;unitId:string;level:string;question:number;selected:number;correct:boolean;createdAt:Date};
type Input={id:string;question:number;selected:number};
function lessonFor(unitId:string,level:string){const l=grammarFor(unitId);if(!l||l.level!==level)throw new BadRequestException('该语法微课不存在或等级不匹配');return l}
export function grammarEvidence(lesson:GrammarLesson,rows:Attempt[]){
 const seen=new Set<string>();
 const valid=rows.filter(a=>a.unitId===lesson.unitId&&a.level===lesson.level&&Number.isInteger(a.question)&&Number.isInteger(a.selected)&&a.selected>=0&&!!lesson.questions[a.question]?.options[a.selected]&&a.correct===(a.selected===lesson.questions[a.question].correct)&&Number.isFinite(a.createdAt.getTime())).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id)).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true});
 const questions=lesson.questions.map((q,i)=>{const history=valid.filter(a=>a.question===i),latest=history[0];return {index:i,prompt:q.prompt,options:q.options,attempts:history.length,latest:latest?{correct:latest.correct,createdAt:latest.createdAt.toISOString()}:null}});
 return {unitId:lesson.unitId,level:lesson.level,title:lesson.title,quote:lesson.quote,note:lesson.note,questions,summary:{total:questions.length,assessed:questions.filter(q=>q.latest).length,missed:questions.filter(q=>q.latest?.correct===false).length,correct:questions.filter(q=>q.latest?.correct===true).length}};
}
export async function readGrammar(db:PrismaClient,unitId:string,level:string){const lesson=lessonFor(unitId,level);const rows=await db.spiralGrammarAttempt.findMany({where:{unitId,level}});return grammarEvidence(lesson,rows)}
export async function submitGrammar(db:PrismaClient,unitId:string,level:string,input:Input){
 const lesson=lessonFor(unitId,level),q=lesson.questions[input.question];
 if(!Number.isInteger(input.question)||!q||!Number.isInteger(input.selected)||input.selected<0||input.selected>=q.options.length)throw new BadRequestException('无效语法练习选项');
 const correct=input.selected===q.correct;
 try{return await db.$transaction(async tx=>{
  const prior=await tx.spiralGrammarAttempt.findUnique({where:{id:input.id}});
  if(prior&&(prior.unitId!==unitId||prior.level!==level||prior.question!==input.question||prior.selected!==input.selected))throw new ConflictException('请求标识已使用');
  const saved=prior??await tx.spiralGrammarAttempt.create({data:{id:input.id,unitId,level,question:input.question,selected:input.selected,correct}});
  return {id:saved.id,question:saved.question,selected:saved.selected,correct:saved.correct,correctIndex:q.correct,explanation:q.explanation};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试同一请求');throw e}
}

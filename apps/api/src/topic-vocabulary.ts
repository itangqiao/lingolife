import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { topicUnits, type TopicUnit } from './topic-vocabulary-content';
import type { PublishedLevel } from './story-content';
type Input={id:string;answers:number[];expression:string;selfAssessment:string};
type Db=PrismaClient|Prisma.TransactionClient;
function findUnit(level:PublishedLevel,id:string){const u=topicUnits.find(u=>u.level===level&&u.id===id);if(!u)throw new BadRequestException('该主题课程不存在或不属于当前等级');return u}
export function gradeTopic(unit:TopicUnit,answers:number[]){
 if(answers.length!==unit.items.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=unit.items[i].options.length))throw new BadRequestException('请完成全部搭配题');
 return {correct:answers.filter((a,i)=>a===unit.items[i].correct).length,total:unit.items.length};
}
export async function topicCatalog(db:Db,level:PublishedLevel){
 const attempts=await db.topicVocabularyAttempt.findMany({where:{level},orderBy:[{createdAt:'desc'},{id:'asc'}],select:{unitId:true,answers:true,correct:true,total:true,createdAt:true,selfAssessment:true}});
 const units=topicUnits.filter(u=>u.level===level).map(u=>{
  const history=attempts.filter(a=>a.unitId===u.id),latest=history[0],answers=latest?.answers as number[]|undefined;
  return {id:u.id,title:u.title,zh:u.zh,series:u.series?{title:u.series.title,episode:u.series.episode}:undefined,size:u.items.length,attempts:history.length,latest:latest?{correct:latest.correct,total:latest.total,createdAt:latest.createdAt,selfAssessment:latest.selfAssessment}:null,missed:answers?u.items.filter((item,i)=>answers[i]!==item.correct).map(item=>({id:item.id,phrase:item.phrase,meaning:item.meaning})):[]};
 });
 return {units,completed:units.filter(u=>u.attempts>0).length,total:units.length,attempts:attempts.length,correct:attempts.reduce((n,a)=>n+a.correct,0),questions:attempts.reduce((n,a)=>n+a.total,0),notice:'原创主题课程，独立于主线章节解锁。等级为编辑目标；选择题评价当前搭配语境，迁移表达由本人自评。积分、FSRS 和词汇星级不会自动改变。'};
}
export function topicLesson(level:PublishedLevel,id:string){
 const u=findUnit(level,id);
 return {...u,reference:undefined,items:u.items.map(({correct,explanation,...i})=>i)};
}
export async function submitTopic(db:PrismaClient,level:PublishedLevel,id:string,input:Input){
 const unit=findUnit(level,id),score=gradeTopic(unit,input.answers);
 const expression=input.expression.trim();
 if(!expression||expression.length>2000||!/[A-Za-z]/.test(expression)||!['independent','assisted','uncertain'].includes(input.selfAssessment))throw new BadRequestException('请填写英文迁移表达并完成自评');
 try{return await db.$transaction(async tx=>{
  const prior=await tx.topicVocabularyAttempt.findUnique({where:{id:input.id}});
  if(prior&&(prior.level!==level||prior.unitId!==id||prior.expression!==expression||prior.selfAssessment!==input.selfAssessment||JSON.stringify(prior.answers)!==JSON.stringify(input.answers)))throw new ConflictException('请求标识已使用');
  const saved=prior??await tx.topicVocabularyAttempt.create({data:{id:input.id,unitId:id,level,answers:input.answers,expression,selfAssessment:input.selfAssessment,...score}});
  return {id:saved.id,correct:saved.correct,total:saved.total,expression:saved.expression,selfAssessment:saved.selfAssessment,reference:unit.reference,items:unit.items.map((item,i)=>({...item,selected:input.answers[i]}))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试同一请求');throw e}
}

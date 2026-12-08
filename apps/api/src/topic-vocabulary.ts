import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { topicUnits, topicVocabularyTags, type TopicUnit,type TopicLevel } from './topic-vocabulary-content';
import { spiralCafeUnits } from './spiral-cafe-content';
import { buildArgumentRoute } from './argument-reading-route';
import {spiralGrammar} from './spiral-grammar';
import {buildTopicDiagnostic} from './topic-diagnostic';
export function topicSourceCounts(unit:TopicUnit<TopicLevel>){
 const rows=unit.items.map(topicVocabularyTags);
 return {ielts:rows.filter(t=>t.includes('雅思词表收录')).length,graduate:rows.filter(t=>t.includes('考研词表收录')).length,overlap:rows.filter(t=>t.includes('雅思×考研交集')).length,extension:rows.filter(t=>t.includes('主题扩展')).length};
}
export type PathAttempt={unitId:string;level:string;answers:unknown;createdAt:Date;id:string};
export function buildTopicPaths(attempts:PathAttempt[]){
 const stages=spiralCafeUnits.map(u=>{
  const valid=attempts.filter(a=>a.unitId===u.id&&a.level===u.level&&Array.isArray(a.answers)&&a.answers.length===u.items.length&&a.answers.every((x,i)=>Number.isInteger(x)&&x>=0&&x<u.items[i].options.length));
  const ordered=[...new Map(valid.map(a=>[a.id,a])).values()].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||a.id.localeCompare(b.id));
  const latest=ordered[0];
  return {unitId:u.id,level:u.level,episode:u.series!.episode,title:u.title,zh:u.zh,words:u.series!.reading.map(p=>p.en).join(' ').split(/\s+/).length,expressions:u.items.map(i=>i.phrase),attempts:ordered.length,latest:latest?{correct:gradeTopic(u,latest.answers as number[]).correct,total:u.items.length}:null};
 });
 return {paths:[{id:'spiral-cafe',title:spiralCafeUnits[0].series!.title,stages,completed:stages.filter(s=>s.attempts>0).length,total:stages.length,next:stages.find(s=>!s.attempts)?.unitId??null}],notice:'六个等级共享人物和主题，按语言复杂度逐渐深入。各阶段可独立学习，完成表示已有真实提交，不代表已掌握或通过等级认证。'};
}
export async function topicPaths(db:Db){
 const rows=await db.topicVocabularyAttempt.findMany({where:{unitId:{in:spiralCafeUnits.map(u=>u.id)}},select:{unitId:true,level:true,answers:true,createdAt:true,id:true}});
 return buildTopicPaths(rows);
}
type Input={id:string;answers:number[];analysisAnswers?:number[];expression:string;selfAssessment:string};
type Db=PrismaClient|Prisma.TransactionClient;
function findUnit(level:TopicLevel,id:string){const u=topicUnits.find(u=>u.level===level&&u.id===id);if(!u)throw new BadRequestException('该主题课程不存在或不属于当前等级');return u}
export function gradeTopic(unit:TopicUnit<TopicLevel>,answers:number[]){
 if(answers.length!==unit.items.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=unit.items[i].options.length))throw new BadRequestException('请完成全部搭配题');
 return {correct:answers.filter((a,i)=>a===unit.items[i].correct).length,total:unit.items.length};
}
export function gradeTopicArgument(unit:TopicUnit<TopicLevel>,answers:number[]){
 const questions=unit.argument?.questions;
 if(!questions)throw new BadRequestException('当前课程没有阅读理解任务');
 if(!Array.isArray(answers)||answers.length!==questions.length||answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=questions[i].options.length))throw new BadRequestException('请完成全部阅读理解题');
 return {correct:answers.filter((a,i)=>a===questions[i].correct).length,total:questions.length};
}
export async function topicCatalog(db:Db,level:TopicLevel){
 const attempts=await db.topicVocabularyAttempt.findMany({where:{level},orderBy:[{createdAt:'desc'},{id:'asc'}],select:{id:true,unitId:true,level:true,answers:true,correct:true,total:true,createdAt:true,selfAssessment:true,analysisAnswers:true,analysisCorrect:true,analysisTotal:true}});
 const grammarAttempts=await db.spiralGrammarAttempt.findMany({where:{level}});
 const diagnostic=buildTopicDiagnostic(level,topicUnits,attempts,spiralGrammar,grammarAttempts);
 const argumentRoute=buildArgumentRoute(level,topicUnits,attempts);
 const argumentStages=argumentRoute?[argumentRoute.recommended,...argumentRoute.alternatives]:[];
 const units=topicUnits.filter(u=>u.level===level).map(u=>{
  const history=attempts.filter(a=>a.unitId===u.id),latest=history[0],answers=latest?.answers as number[]|undefined;
  const argumentStage=argumentStages.find(s=>s.unitId===u.id);
  return {id:u.id,title:u.title,zh:u.zh,series:u.series?{title:u.series.title,episode:u.series.episode}:undefined,size:u.items.length,sourceCounts:topicSourceCounts(u),attempts:history.length,latest:latest?{correct:latest.correct,total:latest.total,createdAt:latest.createdAt,selfAssessment:latest.selfAssessment,argument:argumentStage?.latest?{correct:argumentStage.latest.correct,total:argumentStage.latest.total}:null}:null,argumentMissed:argumentStage?.missed??[],missed:answers?u.items.filter((item,i)=>answers[i]!==item.correct).map(item=>({id:item.id,phrase:item.phrase,meaning:item.meaning})):[]};
 });
 return {units,argumentRoute,diagnostic,completed:units.filter(u=>u.attempts>0).length,total:units.length,attempts:attempts.length,correct:attempts.reduce((n,a)=>n+a.correct,0),questions:attempts.reduce((n,a)=>n+a.total,0),argumentCorrect:attempts.reduce((n,a)=>n+(a.analysisCorrect??0),0),argumentQuestions:attempts.reduce((n,a)=>n+(a.analysisTotal??0),0),notice:'原创主题课程，独立于主线章节解锁。搭配题与分级阅读理解分别计分；迁移表达采用学习者自评。积分、FSRS 和词汇星级不会自动改变。'};
}
export function topicLesson(level:TopicLevel,id:string){
 const u=findUnit(level,id);
 const argument=u.argument?{...u.argument,questions:u.argument.questions.map(({correct,explanation,...q})=>q)}:undefined;
 return {...u,reference:undefined,argument,items:u.items.map(({correct,explanation,...i})=>({...i,tags:topicVocabularyTags(i)}))};
}
export async function submitTopic(db:PrismaClient,level:TopicLevel,id:string,input:Input){
 const unit=findUnit(level,id),score=gradeTopic(unit,input.answers);
 if(input.analysisAnswers!==undefined&&!unit.argument)throw new BadRequestException('当前课程没有论证分析任务');
 const analysisScore=input.analysisAnswers===undefined?null:gradeTopicArgument(unit,input.analysisAnswers);
 const analysisAnswers=input.analysisAnswers;
 const expression=input.expression.trim();
 if(!expression||expression.length>2000||!/[A-Za-z]/.test(expression)||!['independent','assisted','uncertain'].includes(input.selfAssessment))throw new BadRequestException('请填写英文迁移表达并完成自评');
 try{return await db.$transaction(async tx=>{
  const prior=await tx.topicVocabularyAttempt.findUnique({where:{id:input.id}});
  if(prior&&(prior.level!==level||prior.unitId!==id||prior.expression!==expression||prior.selfAssessment!==input.selfAssessment||JSON.stringify(prior.answers)!==JSON.stringify(input.answers)||JSON.stringify(prior.analysisAnswers??null)!==JSON.stringify(analysisAnswers??null)))throw new ConflictException('请求标识已使用');
  const saved=prior??await tx.topicVocabularyAttempt.create({data:{id:input.id,unitId:id,level,answers:input.answers,expression,selfAssessment:input.selfAssessment,...score,...(analysisScore&&analysisAnswers?{analysisAnswers,analysisCorrect:analysisScore.correct,analysisTotal:analysisScore.total}:{})}});
  return {id:saved.id,correct:saved.correct,total:saved.total,expression:saved.expression,selfAssessment:saved.selfAssessment,reference:unit.reference,items:unit.items.map((item,i)=>({...item,selected:input.answers[i],tags:topicVocabularyTags(item)})),argument:analysisScore&&unit.argument?{title:unit.argument.title,intro:unit.argument.intro,correct:analysisScore.correct,total:analysisScore.total,questions:unit.argument.questions.map((q,i)=>({...q,selected:analysisAnswers![i]}))}:undefined};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('保存冲突，请重试同一请求');throw e}
}

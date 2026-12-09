import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { makeQuiz, type QuizSense, type QuizKind, type QuizMode } from './personal-sense-quiz';

export function localDayKey(date:Date,timeZone:string){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const get=(key:string)=>parts.find(p=>p.type===key)?.value;
  return [get('year'),get('month'),get('day')].join('-');
}
export function dailyTask(done:number,available:number,goal=10){
  return {done,available,goal,remaining:Math.min(available,Math.max(0,goal-done))};
}
export function suggestedQuizMode(meaningWrong:number,blankWrong:number,meaningAvailable:number,blankAvailable:number):QuizMode{
  if(!meaningAvailable)return blankAvailable?'blank':'mixed';
  if(!blankAvailable)return 'meaning';
  if(meaningWrong>blankWrong)return 'meaning';
  if(blankWrong>meaningWrong)return 'blank';
  return 'mixed';
}
export async function personalSenseDaily(db:PrismaClient,bankId:string|undefined,timeZone:string,now=new Date()){
  let date:string;
  try{date=localDayKey(now,timeZone)}catch{throw new BadRequestException('无效时区')}
  const since=new Date(now.getTime()-48*3600000);
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const wordScope:Prisma.WordWhereInput=bankId?{banks:{some:{bankId}}}:{};
    const scope:Prisma.WordSenseWhereInput={archivedAt:null,word:wordScope};
    const [senses,reviews,answers,recent,wordsWithoutSenses]=await Promise.all([
      tx.wordSense.findMany({where:scope,select:{id:true,wordId:true,part:true,meaning:true,example:true,reviewDueAt:true,word:{select:{text:true}}}}),
      tx.wordSenseReview.findMany({where:{sense:scope,reviewedAt:{gte:since,lte:now}},select:{reviewedAt:true}}),
      tx.wordSenseQuiz.findMany({where:{sense:scope,answeredAt:{gte:since,lte:now}},select:{answeredAt:true}}),
      tx.wordSenseQuiz.findMany({where:{sense:scope,answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:500,select:{senseId:true,kind:true,correct:true}}),
      tx.word.count({where:{...wordScope,personalSenses:{none:{archivedAt:null}}}})
    ]);
    const groups=new Map<string,QuizSense[]>();
    for(const sense of senses){const list=groups.get(sense.wordId)??[];list.push(sense);groups.set(sense.wordId,list)}
    const eligible:Record<QuizKind,Set<string>>={meaning:new Set(),blank:new Set()};
    let due=0,fresh=0,missingExample=0;
    for(const sense of senses){
      if(!sense.example.trim()){missingExample++;continue}
      if(!sense.reviewDueAt)fresh++;
      else if(sense.reviewDueAt<=now)due++;
      for(const kind of ['meaning','blank'] as const)if(makeQuiz(sense,groups.get(sense.wordId)??[],kind))eligible[kind].add(sense.id);
    }
    const last=new Map<string,boolean|null>();
    for(const item of recent){const key=item.senseId+':'+item.kind;if(!last.has(key))last.set(key,item.correct)}
    const meaningWrong=[...eligible.meaning].filter(id=>last.get(id+':meaning')===false).length;
    const blankWrong=[...eligible.blank].filter(id=>last.get(id+':blank')===false).length;
    const mode=suggestedQuizMode(meaningWrong,blankWrong,eligible.meaning.size,eligible.blank.size);
    const quizAvailable=mode==='mixed'?new Set([...eligible.meaning,...eligible.blank]).size:eligible[mode].size;
    const reviewDone=reviews.filter(r=>localDayKey(r.reviewedAt,timeZone)===date).length;
    const quizDone=answers.filter(a=>a.answeredAt&&localDayKey(a.answeredAt,timeZone)===date).length;
    return {date,timeZone,bankId:bankId??null,review:{...dailyTask(reviewDone,due+fresh),due,fresh},quiz:{...dailyTask(quizDone,quizAvailable),mode,meaningWrong,blankWrong},gaps:{wordsWithoutSenses,missingExample}};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

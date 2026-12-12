import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { matchContrast, shuffleContrastOptions } from './collocation-contrast';
import { containsPhrase } from '../vocabulary/senses/sense-collocations';

const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function maskCollocation(text:string,phrase:string){
  const term=phrase.trim();
  if(!term||norm(text)===norm(term))return null;
  const escaped=term.split(/\s+/u).map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+');
  const pattern=new RegExp('(?<![\\p{L}\\p{N}_’\\x27-])'+escaped+'(?![\\p{L}\\p{N}_’\\x27-])','giu');
  const hits=[...text.matchAll(pattern)];
  if(hits.length!==1)return null;
  const hit=hits[0],i=hit.index!;
  return text.slice(0,i)+'_____'+text.slice(i+hit[0].length);
}
export const correctCollocation=(answer:string,response:string)=>norm(answer)===norm(response);
type Candidate={id:string;phrase:string;meaning:string;version:number;fingerprint:string;senseFingerprint:string;sourceExampleId:string|null;sense:{fingerprint:string;example:string;part:string;word?:{text:string};examples:{id:string;text:string;senseFingerprint:string}[]}};
export type CollocationQuizMode='cloze'|'recall'|'contrast'|'production';
export function productionHit(response:string,phrase:string){
  // Presence evidence only: require the target plus at least one additional English word.
  if(!containsPhrase(response,phrase))return false;
  const words=(value:string)=>value.normalize('NFKC').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/gu)?.length??0;
  return words(response)>words(phrase);
}
export function scoreCollocation(mode:string,phrase:string,response:string){return mode==='production'?productionHit(response,phrase):correctCollocation(phrase,response)}
type ContextHistory={example:string;answeredAt:Date|null;collocationVersion:number;collocationFingerprint:string;senseFingerprint:string};
export function makeCollocationQuestion(row:Candidate,mode:CollocationQuizMode='cloze',history:readonly ContextHistory[]=[]){
  if(row.senseFingerprint!==row.sense.fingerprint||!row.meaning.trim())return null;
  const examples=row.sense.examples.filter(e=>e.senseFingerprint===row.senseFingerprint);
  const preferred=examples.find(e=>e.id===row.sourceExampleId);
  const base={collocationId:row.id,collocationVersion:row.version,collocationFingerprint:row.fingerprint,senseFingerprint:row.senseFingerprint,phrase:row.phrase,meaning:row.meaning,part:row.sense.part,mode};
  if(mode==='contrast'){
    const reference=matchContrast({phrase:row.phrase,meaning:row.meaning,word:row.sense.word?.text??'',part:row.sense.part});
    if(!reference)return null;
    return {...base,exampleId:null,...reference,options:shuffleContrastOptions(reference.options)};
  }
  const choices=[...(preferred?[{id:preferred.id,text:preferred.text}]:[]),{id:null,text:row.sense.example},...examples.filter(e=>e.id!==preferred?.id)];
  if(mode==='recall'||mode==='production'){
    const context=choices.find(c=>maskCollocation(c.text,row.phrase));
    return {...base,exampleId:context?.id??null,example:context?.text??'',prompt:row.meaning,options:[] as string[]};
  }
  // Rotate current-version cloze contexts: unseen first, then least recently answered.
  // Normalized identical sentences share evidence even when stored under different IDs.
  const recent=new Map<string,number>();
  for(const attempt of history){
    if(!attempt.answeredAt||attempt.collocationVersion!==row.version||attempt.collocationFingerprint!==row.fingerprint||attempt.senseFingerprint!==row.senseFingerprint)continue;
    const key=norm(attempt.example),time=attempt.answeredAt.getTime();
    recent.set(key,Math.max(recent.get(key)??Number.NEGATIVE_INFINITY,time));
  }
  const candidates=choices.flatMap(context=>{
    const prompt=maskCollocation(context.text,row.phrase);
    return prompt?[{...context,prompt}]:[];
  });
  candidates.sort((a,b)=>{
    const aTime=recent.get(norm(a.text)),bTime=recent.get(norm(b.text));
    if(aTime===undefined)return bTime===undefined?0:-1;
    if(bTime===undefined)return 1;
    return aTime-bTime;
  });
  const selected=candidates[0];
  return selected?{...base,exampleId:selected.id,example:selected.text,prompt:selected.prompt,options:[] as string[]}:null;
}
export async function issueCollocationQuiz(db:PrismaClient,bankId?:string,limit=10,senseId?:string,mode:CollocationQuizMode='cloze'){
  if(!['cloze','recall','contrast','production'].includes(mode))throw new BadRequestException('无效搭配训练模式');
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const scope:Prisma.WordSenseCollocationWhereInput={archivedAt:null,sense:{archivedAt:null,...(senseId?{id:senseId}:{}),...(bankId?{word:{banks:{some:{bankId}}}}:{})}};
    const rows=await tx.wordSenseCollocation.findMany({where:scope,orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,phrase:true,meaning:true,version:true,fingerprint:true,senseFingerprint:true,sourceExampleId:true,sense:{select:{fingerprint:true,example:true,part:true,word:{select:{text:true}},examples:{where:{archivedAt:null},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,text:true,senseFingerprint:true}}}},quizItems:{where:{answeredAt:{not:null},mode},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:mode==='cloze'?100:1,select:{correct:true,collocationVersion:true,collocationFingerprint:true,senseFingerprint:true,example:true,answeredAt:true}}}});
    const rank=(r:typeof rows[number])=>{const latest=r.quizItems[0];return !latest||latest.collocationVersion!==r.version?1:latest.correct===false?0:2};
    const questions=rows.sort((a,b)=>rank(a)-rank(b)||(a.quizItems[0]?.answeredAt?.getTime()??0)-(b.quizItems[0]?.answeredAt?.getTime()??0)).map(row=>makeCollocationQuestion(row,mode,row.quizItems)).filter(q=>q!==null).slice(0,limit).map(q=>({...q,id:randomUUID()}));
    if(questions.length)await tx.wordSenseCollocationQuiz.createMany({data:questions});
    return {items:questions.map(({id,prompt,meaning,part,mode,options,phrase})=>({id,kind:mode==='contrast'?'choice':mode==='production'?'production':'blank',mode,prompt,options,clue:meaning,part,...(mode==='production'?{targetPhrase:phrase}:{})}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function answerCollocationQuiz(db:PrismaClient,id:string,answer:string){
  const response=answer.trim();
  if(!response||response.length>2000)throw new BadRequestException('请输入有效答案');
  return db.$transaction(async tx=>{
    const issued=await tx.wordSenseCollocationQuiz.findUnique({where:{id},select:{collocation:{select:{id:true,senseId:true}}}});
    if(!issued)throw new NotFoundException('搭配题不存在');
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${issued.collocation.senseId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "WordSenseCollocationQuiz" WHERE id = ${id} FOR UPDATE`;
    const row=await tx.wordSenseCollocationQuiz.findUniqueOrThrow({where:{id}});
    if(row.mode==='contrast'&&(!Array.isArray(row.options)||!row.options.includes(response)))throw new BadRequestException('请选择题目提供的搭配');
    if(row.response!==null&&row.response!==response)throw new ConflictException('此题已提交，请使用原答案重试');
    if(row.response===null){
      const current=await tx.wordSenseCollocation.findUnique({where:{id:row.collocationId},select:{version:true,fingerprint:true,senseFingerprint:true,archivedAt:true,senseId:true,sense:{select:{fingerprint:true,example:true,archivedAt:true}}}});
      if(!current||current.archivedAt||current.sense.archivedAt||current.version!==row.collocationVersion||current.fingerprint!==row.collocationFingerprint||current.senseFingerprint!==row.senseFingerprint||current.sense.fingerprint!==row.senseFingerprint)throw new ConflictException('搭配或义项已变化，请重新出题');
      if(row.mode==='cloze'&&row.exampleId){
        const source=await tx.wordSenseExample.findFirst({where:{id:row.exampleId,senseId:current.senseId,senseFingerprint:row.senseFingerprint,archivedAt:null,text:row.example},select:{id:true}});
        if(!source)throw new ConflictException('例句已变化，请重新出题');
      }else if(row.mode==='cloze'&&current.sense.example!==row.example)throw new ConflictException('主例句已变化，请重新出题');
      await tx.wordSenseCollocationQuiz.update({where:{id},data:{response,correct:scoreCollocation(row.mode,row.phrase,response),answeredAt:new Date()}});
    }
    return {mode:row.mode,correct:row.correct??scoreCollocation(row.mode,row.phrase,response),response,answer:row.phrase,wordText:row.phrase,meaning:row.meaning,example:row.example,part:row.part,explanation:row.explanation,referenceLabel:row.referenceLabel,referenceLevel:row.referenceLevel};
  });
}

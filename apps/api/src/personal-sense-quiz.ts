import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { randomInt, randomUUID } from 'node:crypto';

export type QuizKind='meaning'|'blank';
export type QuizMode=QuizKind|'mixed';
export type QuizSense={id:string;wordId:string;part:string;meaning:string;example:string;word:{text:string}};
const normalized=(s:string)=>s.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function maskHeadword(example:string,headword:string){
  const text=headword.trim();
  if(!text)return null;
  const escaped=text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern=new RegExp('(?<![\\p{L}\\p{N}_’\\x27-])'+escaped+'(?![\\p{L}\\p{N}_’\\x27-])','giu');
  const matches=[...example.matchAll(pattern)];
  if(matches.length!==1)return null;
  const hit=matches[0],i=hit.index!;
  return example.slice(0,i)+'_____'+example.slice(i+hit[0].length);
}
function shuffled<T>(items:readonly T[]){
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){const j=randomInt(i+1);[copy[i],copy[j]]=[copy[j],copy[i]]}
  return copy;
}
export function makeQuiz(sense:QuizSense,siblings:QuizSense[],kind:QuizKind){
  const {id,part,meaning,example,word}=sense;
  if(!part.trim()||!meaning.trim()||!example.trim())return null;
  const base={senseId:id,kind,wordText:word.text,part,meaning,example};
  const masked=maskHeadword(example,word.text);
  if(kind==='blank'){
    if(!masked)return null;
    return {...base,prompt:masked,options:[] as string[],answer:word.text};
  }
  if(!masked)return null;
  if(siblings.some(other=>other.id!==id&&other.wordId===sense.wordId&&normalized(other.example)===normalized(example)&&normalized(other.meaning)!==normalized(meaning)))return null;
  const alternatives=new Map<string,string>();
  for(const sibling of siblings){
    if(sibling.id===id||sibling.wordId!==sense.wordId||!sibling.meaning.trim()||!sibling.example.trim()||normalized(sibling.example)===normalized(example))continue;
    const key=normalized(sibling.meaning);
    if(key!==normalized(meaning))alternatives.set(key,sibling.meaning);
  }
  if(!alternatives.size)return null;
  return {...base,prompt:example,options:shuffled([meaning,...shuffled([...alternatives.values()]).slice(0,3)]),answer:meaning};
}
export type ContextSense=QuizSense&{fingerprint:string;examples:{id:string;text:string;senseFingerprint:string}[]};
export type QuizContext={example:string;exampleId:string|null};
export type RecentContext={senseId:string;kind:string;example:string};
export const contextSelect={id:true,wordId:true,part:true,meaning:true,example:true,fingerprint:true,word:{select:{text:true}},examples:{where:{archivedAt:null},orderBy:[{createdAt:'asc' as const},{id:'asc' as const}],select:{id:true,text:true,senseFingerprint:true}}} satisfies Prisma.WordSenseSelect;
export function quizContexts(sense:ContextSense):QuizContext[]{
  const rows:QuizContext[]=[],seen=new Set<string>();
  if(sense.example.trim()){rows.push({example:sense.example,exampleId:null});seen.add(normalized(sense.example))}
  for(const row of sense.examples){
    const key=normalized(row.text);
    if(row.senseFingerprint!==sense.fingerprint||!key||seen.has(key))continue;
    seen.add(key);rows.push({example:row.text,exampleId:row.id});
  }
  return rows;
}
export function contextSiblings(senses:ContextSense[]):QuizSense[]{
  return senses.flatMap(s=>quizContexts(s).map(c=>({...s,example:c.example})));
}
export function contextHistory(recent:readonly RecentContext[]){
  const result=new Map<string,number>();
  recent.forEach((r,index)=>{const key=JSON.stringify([r.senseId,r.kind,normalized(r.example)]);if(!result.has(key))result.set(key,index)});
  return result;
}
export function makeContextQuiz(sense:ContextSense,siblings:QuizSense[],kind:QuizKind,history:ReadonlyMap<string,number>=new Map()){
  const contexts=quizContexts(sense);
  // No recent answer ranks ahead of any recently answered context; older answers rank next.
  const rank=(c:QuizContext)=>history.get(JSON.stringify([sense.id,kind,normalized(c.example)]))??Number.POSITIVE_INFINITY;
  contexts.sort((a,b)=>rank(a)===rank(b)?0:rank(a)>rank(b)?-1:1);
  for(const c of contexts){
    const question=makeQuiz({...sense,example:c.example},siblings,kind);
    if(question)return {...question,exampleId:c.exampleId};
  }
  return null;
}
type Exposure={senseId:string;example:string;part:string;meaning:string};
type PriorQuiz=Exposure&{kind:string;correct:boolean|null;answeredAt:Date|null};
type PriorReview=Exposure&{rating:number};
export function novelContextEvidence(quizzes:readonly PriorQuiz[],reviews:readonly PriorReview[]){
  const seen=new Map<string,Set<string>>(),known=new Set<string>();
  const identity=(row:Exposure)=>JSON.stringify([row.senseId,row.part,row.meaning]);
  function encounter(row:Exposure,success:boolean){
    const id=identity(row),contexts=seen.get(row.senseId)??new Set<string>();
    contexts.add(normalized(row.example));seen.set(row.senseId,contexts);
    if(success)known.add(id);
  }
  quizzes.forEach(row=>encounter(row,row.kind==='meaning'&&row.correct===true&&!!row.answeredAt));
  reviews.forEach(row=>encounter(row,row.rating>=3));
  return {seen,known};
}
export function makeNovelContextQuiz(sense:ContextSense,siblings:QuizSense[],evidence:ReturnType<typeof novelContextEvidence>){
  if(!evidence.known.has(JSON.stringify([sense.id,sense.part,sense.meaning])))return null;
  const seen=evidence.seen.get(sense.id);
  for(const c of quizContexts(sense)){
    if(seen?.has(normalized(c.example)))continue;
    const question=makeQuiz({...sense,example:c.example},siblings,'meaning');
    if(question)return {...question,exampleId:c.exampleId};
  }
  return null;
}
export async function issuePersonalQuiz(db:PrismaClient,mode:QuizMode,bankId?:string,limit=10,senseId?:string,novelContext=false){
  if(!['meaning','blank','mixed'].includes(mode)||novelContext&&mode!=='meaning')throw new BadRequestException('无效训练模式；新语境测试仅支持词义辨析');
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const scope:Prisma.WordSenseWhereInput={archivedAt:null,...(bankId?{word:{banks:{some:{bankId}}}}:{})};
    const senses=await tx.wordSense.findMany({where:scope,select:contextSelect,orderBy:[{createdAt:'asc'},{id:'asc'}]});
    const groups=new Map<string,QuizSense[]>();
    for(const sense of contextSiblings(senses)){const items=groups.get(sense.wordId)??[];items.push(sense);groups.set(sense.wordId,items)}
    if(novelContext){
      // Include every issued question (even unanswered) and every completed recall. No recent-history cutoff.
      const targetScope:Prisma.WordSenseWhereInput={...scope,...(senseId?{id:senseId}:{})};
      const [quizzes,reviews]=await Promise.all([
        tx.wordSenseQuiz.findMany({where:{sense:targetScope},select:{senseId:true,example:true,part:true,meaning:true,kind:true,correct:true,answeredAt:true}}),
        tx.wordSenseReview.findMany({where:{sense:targetScope},distinct:['senseId','example','part','meaning','rating'],select:{senseId:true,example:true,part:true,meaning:true,rating:true}})
      ]);
      const evidence=novelContextEvidence(quizzes,reviews);
      const candidates=senses.filter(s=>!senseId||s.id===senseId).map(s=>makeNovelContextQuiz(s,groups.get(s.wordId)??[],evidence)).filter(q=>q!==null).slice(0,limit);
      const rows=candidates.map(q=>({...q,id:randomUUID(),novelContext:true}));
      if(rows.length)await tx.wordSenseQuiz.createMany({data:rows});
      return {items:rows.map(({id,kind,prompt,options,wordText,part})=>({id,kind,prompt,options,part,wordText,novelContext:true}))};
    }
    const recent=await tx.wordSenseQuiz.findMany({where:{answeredAt:{not:null},sense:scope},select:{senseId:true,kind:true,correct:true,example:true},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:500});
    const latest=new Map<string,boolean|null>();
    for(const row of recent){const key=row.senseId+':'+row.kind;if(!latest.has(key))latest.set(key,row.correct)}
    const rank=(id:string,kind:QuizKind)=>{const status=latest.get(id+':'+kind);return status===false?0:status===undefined?1:2};
    const history=contextHistory(recent);
    const kinds:QuizKind[]=mode==='mixed'?['meaning','blank']:[mode];
    const queues=kinds.map(kind=>senses.filter(s=>!senseId||s.id===senseId).map(s=>makeContextQuiz(s,groups.get(s.wordId)??[],kind,history)).filter(q=>q!==null).sort((a,b)=>rank(a.senseId,kind)-rank(b.senseId,kind)));
    const candidates:NonNullable<ReturnType<typeof makeContextQuiz>>[]=[];
    const seen=new Set<string>();
    while(candidates.length<limit&&queues.some(q=>q.length)){
      for(const queue of queues){
        let next=queue.shift();
        while(next&&seen.has(next.senseId))next=queue.shift();
        if(next&&candidates.length<limit){candidates.push(next);seen.add(next.senseId)}
      }
    }
    const rows=candidates.map(q=>({...q,id:randomUUID()}));
    if(rows.length)await tx.wordSenseQuiz.createMany({data:rows});
    return {items:rows.map(({id,kind,prompt,options,wordText,part,meaning})=>({id,kind,prompt,options,part,...(kind==='meaning'?{wordText}:{clue:meaning})}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

export async function answerPersonalQuiz(db:PrismaClient,id:string,response:string){
  const submitted=response.trim();
  if(!submitted||submitted.length>2000)throw new BadRequestException('请输入有效答案');
  return db.$transaction(async tx=>{
    const issued=await tx.wordSenseQuiz.findUnique({where:{id},select:{senseId:true}});
    if(!issued)throw new NotFoundException('题目不存在');
    await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${issued.senseId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "WordSenseQuiz" WHERE id = ${id} FOR UPDATE`;
    const row=await tx.wordSenseQuiz.findUnique({where:{id}});
    if(!row)throw new NotFoundException('题目不存在');
    const options=Array.isArray(row.options)?row.options:[];
    if(row.kind==='meaning'&&!options.includes(submitted))throw new BadRequestException('请选择题目提供的释义');
    if(row.response!==null&&row.response!==submitted)throw new ConflictException('此题已提交，请使用原答案重试');
    if(row.response===null){
      const sense=await tx.wordSense.findUnique({where:{id:row.senseId},select:{archivedAt:true,part:true,meaning:true,example:true,fingerprint:true,word:{select:{text:true}}}});
      if(!sense||sense.archivedAt||sense.part!==row.part||sense.meaning!==row.meaning||sense.word.text!==row.wordText)throw new ConflictException('义项已修改或归档，请重新出题');
      if(row.exampleId){
        const context=await tx.wordSenseExample.findFirst({where:{id:row.exampleId,senseId:row.senseId,senseFingerprint:sense.fingerprint,archivedAt:null,text:row.example},select:{id:true}});
        if(!context)throw new ConflictException('例句已修改或归档，请重新出题');
      }else if(sense.example!==row.example)throw new ConflictException('主例句已修改，请重新出题');
    }
    const correct=row.kind==='blank'?normalized(submitted)===normalized(row.answer):submitted===row.answer;
    if(row.response===null)await tx.wordSenseQuiz.update({where:{id},data:{response:submitted,correct,answeredAt:new Date()}});
    return {correct:row.correct??correct,answer:row.answer,wordText:row.wordText,meaning:row.meaning,example:row.example,part:row.part,novelContext:row.novelContext};
  });
}

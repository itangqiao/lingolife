import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma,type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { topicUnits, type TopicLevel, type TopicUnit } from './topic-vocabulary-content';
import { containsPhrase } from './sense-collocations';
import { compositionModes, examCompositionTask, type CompositionMode } from './collocation-exam-composition-content';
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
const pos=(s:string)=>norm(s).replace(/\.$/,'');
type Chunk={id:string;phrase:string;meaning:string;word:string;part:string;version:number;fingerprint:string;senseFingerprint:string};
type Target={collocationId:string;phrase:string;meaning:string;version:number;fingerprint:string;senseFingerprint:string;example:string};
export function compositionCandidates(chunks:readonly Chunk[],units:readonly TopicUnit<TopicLevel>[]=topicUnits,level?:string,mode:CompositionMode='general'){
 const index=new Map<string,Chunk[]>();
 for(const c of chunks){const k=norm(c.phrase),list=index.get(k)??[];list.push(c);index.set(k,list)}
 return units.flatMap(unit=>{
  if(level&&unit.level!==level)return [];
  const exam=examCompositionTask(unit.id,mode);
  if(mode!=='general'&&!exam)return [];
  const used=new Set<string>(),targets:Target[]=[];
  for(const item of unit.items){
   const key=norm(item.phrase);
   if(used.has(key)||(exam&&!exam.phrases.some(p=>norm(p)===key)))continue;
   const c=index.get(key)?.find(r=>norm(r.meaning)===norm(item.meaning)&&(!item.core||(norm(r.word)===norm(item.core.headword)&&pos(r.part)===pos(item.core.pos))));
   if(!c)continue;
   used.add(key);targets.push({collocationId:c.id,phrase:c.phrase,meaning:c.meaning,version:c.version,fingerprint:c.fingerprint,senseFingerprint:c.senseFingerprint,example:item.example});
   if(targets.length>=3)break;
  }
  const prompt=exam?.prompt??unit.prompt;
  return targets.length>=2&&prompt.trim()?[{unitId:unit.id,title:unit.title,level:unit.level,mode,prompt,guidance:exam?.guidance??[],targets}]:[];
 });
}
export function compositionEvidence(response:string,targets:readonly Target[]){
 return targets.map(t=>({collocationId:t.collocationId,phrase:t.phrase,hit:containsPhrase(response,t.phrase)}));
}
export async function issueComposition(db:PrismaClient,bankId?:string,level?:string,mode:CompositionMode='general'){
 if(!compositionModes.includes(mode))throw new BadRequestException('无效表达任务类型');
 return db.$transaction(async tx=>{
  if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
  const rows=await tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null,...(bankId?{word:{banks:{some:{bankId}}}}:{})}},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,phrase:true,meaning:true,version:true,fingerprint:true,senseFingerprint:true,sense:{select:{fingerprint:true,part:true,word:{select:{text:true}}}}}});
  const candidates=compositionCandidates(rows.filter(r=>r.senseFingerprint===r.sense.fingerprint).map(r=>({...r,word:r.sense.word.text,part:r.sense.part})),topicUnits,level,mode);
  const past=await tx.wordSenseCollocationComposition.groupBy({by:['unitId'],where:{bankId:bankId??null,mode,answeredAt:{not:null}},_max:{answeredAt:true}});
  const last=new Map(past.map(x=>[x.unitId,x._max.answeredAt?.getTime()??0]));
  const preferred=(l:string)=>['A2','B1','B2'].includes(l)?0:1;
  candidates.sort((a,b)=>(last.get(a.unitId)??0)-(last.get(b.unitId)??0)||preferred(a.level)-preferred(b.level)||a.unitId.localeCompare(b.unitId));
  const candidate=candidates[0];if(!candidate)return {item:null,available:0};
  const saved=await tx.wordSenseCollocationComposition.create({data:{id:randomUUID(),bankId:bankId??null,...candidate,targets:candidate.targets as unknown as Prisma.InputJsonArray}});
  return {item:{id:saved.id,title:saved.title,level:saved.level,prompt:saved.prompt,mode:saved.mode,guidance:candidate.guidance,targets:candidate.targets.map(({phrase,meaning})=>({phrase,meaning}))},available:candidates.length};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function answerComposition(db:PrismaClient,id:string,input:string){
 const response=input.trim();
 if(!response||response.length>4000)throw new BadRequestException('请提交不超过 4000 字符的英文表达');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "WordSenseCollocationComposition" WHERE id = ${id} FOR UPDATE`;
  const row=await tx.wordSenseCollocationComposition.findUnique({where:{id}});
  if(!row)throw new NotFoundException('综合表达任务不存在');
  if(row.response!==null&&row.response!==response)throw new ConflictException('任务已提交，请使用原文重试');
  const targets=row.targets as unknown as Target[];
  const evidence=compositionEvidence(response,targets);
  if(row.response===null)await tx.wordSenseCollocationComposition.update({where:{id},data:{response,evidence:evidence as unknown as Prisma.InputJsonArray,answeredAt:new Date()}});
  return {response,evidence,examples:targets.map(({phrase,example})=>({phrase,example}))};
 });
}
export async function readCompositions(db:PrismaClient,bankId?:string,mode?:CompositionMode){
 return db.wordSenseCollocationComposition.findMany({where:{bankId:bankId??null,...(mode?{mode}:{}),answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:10,select:{id:true,title:true,level:true,mode:true,prompt:true,guidance:true,response:true,evidence:true,answeredAt:true}});
}

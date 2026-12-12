import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma,type PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { topicUnits, type TopicLevel, type TopicUnit } from '../immersion/topic-vocabulary-content';
import { containsPhrase } from '../vocabulary/senses/sense-collocations';
import { compositionModes, examCompositionTask, type CompositionMode } from './collocation-exam-composition-content';
import { recommendCompositionSupport } from './collocation-composition-adaptive';
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
const pos=(s:string)=>norm(s).replace(/\.$/,'');
type Chunk={id:string;phrase:string;meaning:string;word:string;part:string;version:number;fingerprint:string;senseFingerprint:string};
type Target={collocationId:string;phrase:string;meaning:string;version:number;fingerprint:string;senseFingerprint:string;example:string};
export const compositionSupports=['full','meaning','independent'] as const;
export type CompositionSupport=typeof compositionSupports[number];
export function compositionHints(targets:readonly Pick<Target,'phrase'|'meaning'>[],support:CompositionSupport){
 return support==='independent'?[]:targets.map(({phrase,meaning})=>support==='meaning'?{meaning}:{phrase,meaning});
}
export function eligibleSupportTargets<T extends Pick<Target,'phrase'|'meaning'>>(targets:readonly T[],prompt:string,guidance:readonly string[],title:string,support:CompositionSupport){
 if(support==='full')return [...targets];
 const visible=[prompt,title,...(support==='meaning'?guidance:[])];
 return targets.filter(t=>!visible.some(s=>containsPhrase(s,t.phrase))&&(support!=='meaning'||!targets.some(other=>containsPhrase(t.meaning,other.phrase))));
}
export function compositionCandidates(chunks:readonly Chunk[],units:readonly TopicUnit<TopicLevel>[]=topicUnits,level?:string,mode:CompositionMode='general',support:CompositionSupport='full'){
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
  }
  const prompt=exam?.prompt??unit.prompt;
  const guidance=support==='independent'?[]:exam?.guidance??[];
  const eligible=eligibleSupportTargets(targets,prompt,guidance,unit.title,support).slice(0,3);
  return eligible.length>=2&&prompt.trim()?[{unitId:unit.id,title:unit.title,level:unit.level,mode,support,prompt,guidance,targets:eligible}]:[];
 });
}
export function compositionEvidence(response:string,targets:readonly Target[]){
 return targets.map(t=>({collocationId:t.collocationId,phrase:t.phrase,hit:containsPhrase(response,t.phrase)}));
}
async function readCompositionChunks(tx:Prisma.TransactionClient,bankId?:string){
  const rows=await tx.wordSenseCollocation.findMany({where:{archivedAt:null,sense:{archivedAt:null,...(bankId?{word:{banks:{some:{bankId}}}}:{})}},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,phrase:true,meaning:true,version:true,fingerprint:true,senseFingerprint:true,sense:{select:{fingerprint:true,part:true,word:{select:{text:true}}}}}});
 return rows.filter(r=>r.senseFingerprint===r.sense.fingerprint).map(r=>({...r,word:r.sense.word.text,part:r.sense.part}));
}
export async function readCompositionRecommendation(db:PrismaClient,bankId:string|undefined,level:string|undefined,mode:CompositionMode,support:CompositionSupport,now=new Date()){
 if(!compositionModes.includes(mode)||!compositionSupports.includes(support)||level!==undefined&&!/^[ABC][12]$/.test(level))throw new BadRequestException('无效表达训练范围');
 return db.$transaction(async tx=>{
  if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
  const chunks=await readCompositionChunks(tx,bankId);
  const candidates=compositionSupports.map(s=>({support:s,items:compositionCandidates(chunks,topicUnits,level,mode,s)}));
  const available=Object.fromEntries(candidates.map(c=>[c.support,c.items.length])) as Record<CompositionSupport,number>;
  const eligible=new Map(candidates.find(c=>c.support===support)!.items.map(c=>[c.unitId,c.targets]));
  const rows=await tx.wordSenseCollocationComposition.findMany({where:{bankId:bankId??null,mode,support,...(level?{level}:{}),answeredAt:{gte:new Date(now.getTime()-30*86400000),lte:now},response:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:100,select:{unitId:true,response:true,targets:true,answeredAt:true}});
  const samples=rows.flatMap(row=>{
   if(!row.response||!row.answeredAt||!Array.isArray(row.targets))return [];
   const previous=row.targets as unknown as Target[],current=eligible.get(row.unitId);
   // Only compare the same current semantic target set, not changed or archived chunks.
   if(!current||current.length!==previous.length||!previous.every(p=>p&&current.some(c=>c.collocationId===p.collocationId&&c.fingerprint===p.fingerprint&&c.senseFingerprint===p.senseFingerprint&&c.version===p.version))||new Set(previous.map(p=>p.collocationId)).size!==previous.length)return [];
   const hits=compositionEvidence(row.response,current).filter(e=>e.hit).length;
   return [{unitId:row.unitId,response:row.response,hits,total:current.length,answeredAt:row.answeredAt}];
  });
  return recommendCompositionSupport(support,samples,available,now);
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function issueComposition(db:PrismaClient,bankId?:string,level?:string,mode:CompositionMode='general',support:CompositionSupport='full'){
 if(!compositionSupports.includes(support))throw new BadRequestException('无效表达提示等级');
 if(!compositionModes.includes(mode))throw new BadRequestException('无效表达任务类型');
 return db.$transaction(async tx=>{
  if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
  const chunks=await readCompositionChunks(tx,bankId);
  const candidates=compositionCandidates(chunks,topicUnits,level,mode,support);
  const past=await tx.wordSenseCollocationComposition.groupBy({by:['unitId'],where:{bankId:bankId??null,mode,support,answeredAt:{not:null}},_max:{answeredAt:true}});
  const last=new Map(past.map(x=>[x.unitId,x._max.answeredAt?.getTime()??0]));
  const preferred=(l:string)=>['A2','B1','B2'].includes(l)?0:1;
  candidates.sort((a,b)=>(last.get(a.unitId)??0)-(last.get(b.unitId)??0)||preferred(a.level)-preferred(b.level)||a.unitId.localeCompare(b.unitId));
  const candidate=candidates[0];if(!candidate)return {item:null,available:0};
  const saved=await tx.wordSenseCollocationComposition.create({data:{id:randomUUID(),bankId:bankId??null,...candidate,targets:candidate.targets as unknown as Prisma.InputJsonArray}});
  return {item:{id:saved.id,title:saved.title,level:saved.level,prompt:saved.prompt,mode:saved.mode,support:saved.support,guidance:candidate.guidance,targets:compositionHints(candidate.targets,support)},available:candidates.length};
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
  return {response,evidence,examples:targets.map(({phrase,meaning,example})=>({phrase,meaning,example}))};
 });
}
export async function readCompositions(db:PrismaClient,bankId?:string,mode?:CompositionMode,support?:CompositionSupport){
 return db.wordSenseCollocationComposition.findMany({where:{bankId:bankId??null,...(mode?{mode}:{}),...(support?{support}:{}),answeredAt:{not:null}},orderBy:[{answeredAt:'desc'},{id:'desc'}],take:10,select:{id:true,title:true,level:true,mode:true,support:true,prompt:true,guidance:true,response:true,evidence:true,answeredAt:true}});
}

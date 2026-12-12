import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { analyzeCoverage, loadLexicalEvidence, singleWord } from '../vocabulary/words/vocabulary-milestones';
import { normalizeStoryTerm } from '../story/story-forms';
import { normalizeName } from '../../shared/normalize';
import { registerLexemes } from '../../shared/shared-lexicon';
import { duePriority } from '../breadth/breadth-learning';

export const radarDigest=(text:string)=>createHash('sha256').update(text).digest('hex');
const percent=(n:number,total:number)=>total?Math.round(n*1000/total)/10:0;
export function normalizeRadarTargets(tokens:string[]){
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>50||tokens.some(t=>typeof t!=='string'||t.length>200||!singleWord(normalizeStoryTerm(t))))throw new BadRequestException('请选择 1–50 个有效词形');
 return [...new Set(tokens.map(normalizeStoryTerm))].sort();
}
export function rankRadar<T extends {token:string;count:number}>(rows:T[],ranks:ReadonlyMap<string,number>){
 return [...rows].sort((a,b)=>b.count-a.count||(ranks.get(a.token)??Number.MAX_SAFE_INTEGER)-(ranks.get(b.token)??Number.MAX_SAFE_INTEGER)||a.token.localeCompare(b.token));
}
export function radarProjection(coverage:{tokens:number;exactKnown:number;mappedKnown:number},selected:{count:number}[]){
 const gain=selected.reduce((n,r)=>n+r.count,0),baseline=coverage.exactKnown+coverage.mappedKnown;
 if(gain<0||baseline+gain>coverage.tokens)throw new BadRequestException('词频覆盖统计不一致，请重新分析');
 return {gain,baselinePercent:percent(baseline,coverage.tokens),projectedPercent:percent(baseline+gain,coverage.tokens),exactProjectedPercent:percent(coverage.exactKnown+gain,coverage.tokens)};
}
export function radarContexts(text:string,targets:ReadonlySet<string>){
 const found=new Map<string,{count:number;context:string;offset:number}>();
 for(const match of text.matchAll(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g)){
  const token=normalizeStoryTerm(match[0]);if(!targets.has(token))continue;
  const old=found.get(token);if(old){old.count++;continue}
  const offset=match.index??0,left=Math.max(0,offset-75),right=Math.min(text.length,offset+match[0].length+75);
  const context=(left>0?'…':'')+text.slice(left,right).replace(/\s+/gu,' ')+(right<text.length?'…':'');
  found.set(token,{count:1,context,offset});
 }
 return found;
}
export async function readReadingRadar(db:PrismaClient,documentId:string,now=new Date()){
 return db.$transaction(async tx=>{
  const doc=await tx.readingDocument.findUnique({where:{id:documentId},select:{id:true,name:true,text:true}});
  if(!doc)throw new NotFoundException('阅读材料不存在');
  const digest=radarDigest(doc.text),lex=await loadLexicalEvidence(tx);
  const coverage=analyzeCoverage(doc.text,lex.evidence,lex.aliases,100);
  const plans=await tx.readingRadarPlan.findMany({where:{documentId:doc.id,contentSha256:digest},orderBy:[{createdAt:'desc'},{id:'asc'}],take:10,include:{bank:{select:{id:true,name:true}}}});
  const unknown=coverage.unknown.filter(x=>x.token.length<=200&&singleWord(x.token));
  const targets=new Set([...unknown.map(x=>x.token),...plans.flatMap(p=>p.targets)]);
  const contexts=radarContexts(doc.text,targets),keys=[...targets];
  const [words,snapshot,refs]=await Promise.all([
   tx.word.findMany({where:{normalized:{in:keys}},select:{id:true,normalized:true,meaning:true,part:true,phonetic:true,mastery:true,breadthState:{select:{dueAt:true}}}}),
   tx.vocabularyFrequencySnapshot.findFirst({where:{sourceKey:'lingevo-oanc-written',unit:'lemma'},orderBy:[{importedAt:'desc'},{id:'asc'}],select:{id:true,entries:{where:{lexemeKey:{in:keys}},select:{lexemeKey:true,rank:true}}}}),
   tx.dictionaryEntryReference.findMany({where:{normalized:{in:keys}},orderBy:[{snapshot:{importedAt:'desc'}},{snapshotId:'asc'}],select:{normalized:true,translation:true,part:true,phonetic:true,snapshotId:true}})
  ]);
  const byWord=new Map(words.map(w=>[w.normalized,w])),ranks=new Map((snapshot?.entries??[]).map(e=>[e.lexemeKey,e.rank]));
  const byRef=new Map<string,typeof refs[number]>();for(const r of refs)if(!byRef.has(r.normalized))byRef.set(r.normalized,r);
  function row(token:string){
   const word=byWord.get(token)??null,ref=byRef.get(token)??null,ctx=contexts.get(token);
   const known=lex.evidence.get(token)?.known===true,cooling=word?.mastery==='NEW'&&duePriority(word.breadthState?.dueAt,now)===2;
   return {token,count:ctx?.count??0,context:ctx?.context??'',offset:ctx?.offset??0,lemma:lex.aliases.get(token)??null,rank:ranks.get(token)??null,known,word,reference:ref,cooling,ready:!!word&&word.mastery==='NEW'&&!!word.meaning.trim()&&!cooling};
  }
  const baselineNow=coverage.exactKnown+coverage.mappedKnown;
  return {documentId:doc.id,name:doc.name,digest,coverage:{tokens:coverage.tokens,unique:coverage.unique,exactKnown:coverage.exactKnown,mappedKnown:coverage.mappedKnown,exactPercent:coverage.exactPercent,withFormsPercent:coverage.withFormsPercent,recordedNew:coverage.recordedNew,unassessed:coverage.unassessed},frequencySnapshotId:snapshot?.id??null,candidates:rankRadar(unknown.map(x=>row(x.token)),ranks),plans:plans.map(p=>{
   const rows=p.targets.map(row),known=rows.filter(r=>r.known).length;
   return {...p,rows:rankRadar(rows,ranks),known,ready:rows.filter(r=>r.ready).length,missingMeaning:rows.filter(r=>!r.known&&!r.word?.meaning.trim()).length,baselinePercent:percent(p.baselineExactKnown+p.baselineMappedKnown,p.tokenCount),projectedPercent:percent(p.baselineExactKnown+p.baselineMappedKnown+p.projectedGain,p.tokenCount),currentPercent:percent(baselineNow,coverage.tokens),deltaPercent:percent(baselineNow-p.baselineExactKnown-p.baselineMappedKnown,p.tokenCount)};
  })};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function saveReadingRadar(db:PrismaClient,documentId:string,input:{digest:string;tokens:string[]}){
 const targets=normalizeRadarTargets(input.tokens);
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "ReadingDocument" WHERE id = ${documentId} FOR UPDATE`;
  const doc=await tx.readingDocument.findUnique({where:{id:documentId},select:{id:true,name:true,text:true}});
  if(!doc)throw new NotFoundException('阅读材料不存在');
  const digest=radarDigest(doc.text);
  if(digest!==input.digest)throw new ConflictException('正文已变化，请重新分析');
  const id=radarDigest(JSON.stringify(['reading-radar-v1',doc.id,digest,targets]));
  const old=await tx.readingRadarPlan.findUnique({where:{id},select:{id:true,bankId:true}});
  if(old)return {...old,replayed:true,createdWords:0,addedLinks:0};
  const lex=await loadLexicalEvidence(tx);
  const coverage=analyzeCoverage(doc.text,lex.evidence,lex.aliases,100);
  const unknown=new Map(coverage.unknown.map(r=>[r.token,r]));
  const selected=targets.map(t=>unknown.get(t));
  if(selected.some(r=>!r))throw new ConflictException('待学词范围已变化，请刷新雷达并重新选择');
  const projection=radarProjection(coverage,selected.flatMap(r=>r?[r]:[]));
  const name='阅读雷达 · '+doc.name.slice(0,40)+' ['+radarDigest(JSON.stringify([doc.id,digest])).slice(0,24)+']';
  const bank=await tx.bank.upsert({where:{nameKey:normalizeName(name)},create:{name,nameKey:normalizeName(name)},update:{}});
  await registerLexemes(tx,targets.map(text=>({text})));
  const created=await tx.word.createMany({data:targets.map(text=>({text,normalized:text,lexemeKey:text})),skipDuplicates:true});
  const words=await tx.word.findMany({where:{normalized:{in:targets}},select:{id:true,normalized:true}});
  if(words.length!==targets.length)throw new ConflictException('词条收录不完整');
  const linked=await tx.bankWord.createMany({data:words.map(w=>({bankId:bank.id,wordId:w.id})),skipDuplicates:true});
  await tx.readingRadarPlan.create({data:{id,documentId:doc.id,bankId:bank.id,contentSha256:digest,targets,tokenCount:coverage.tokens,baselineExactKnown:coverage.exactKnown,baselineMappedKnown:coverage.mappedKnown,projectedGain:projection.gain}});
  return {id,bankId:bank.id,replayed:false,createdWords:created.count,addedLinks:linked.count};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:30000});
}
export async function fillRadarMeaning(db:PrismaClient,documentId:string,planId:string,input:{token:string;meaning:string}){
 const token=normalizeStoryTerm(input.token),meaning=input.meaning.trim();
 if(!singleWord(token)||!meaning||meaning.length>2000)throw new BadRequestException('请填写有效中文释义');
 return db.$transaction(async tx=>{
  const plan=await tx.readingRadarPlan.findFirst({where:{id:planId,documentId},select:{targets:true}});
  if(!plan||!plan.targets.includes(token))throw new NotFoundException('该词不在当前阅读计划中');
  const word=await tx.word.findUnique({where:{normalized:token},select:{id:true,meaning:true,mastery:true}});
  if(!word)throw new NotFoundException('词条不存在，请到个人词库重新收录');
  // Blank-only user-confirmed annotation; never overwrite edited definitions.
  if(word.meaning.trim()||word.mastery!=='NEW')throw new ConflictException('已有资料或掌握状态变化，请在个人词库编辑');
  const changed=await tx.word.updateMany({where:{id:word.id,meaning:word.meaning,mastery:'NEW'},data:{meaning}});
  if(!changed.count)throw new ConflictException('词条已变化，请刷新');
  return {id:word.id,ok:true};
 });
}

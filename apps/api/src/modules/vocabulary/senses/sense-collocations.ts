import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, Mastery, type PrismaClient } from '@prisma/client';
import { createHash } from 'node:crypto';
import { suggestChunks } from '../../collocations/collocation-candidates';
import { summarizeCollocationDiagnostics } from '../../collocations/collocation-diagnostics';

export type CollocationKind='collocation'|'fixed'|'phrasal'|'pattern';
export type CollocationInput={phrase:string;meaning:string;kind:CollocationKind;sourceExampleId?:string};
const normalize=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function containsPhrase(context:string,phrase:string){
  const value=normalize(phrase);
  if(!value)return false;
  const escaped=value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return new RegExp('(?<![\\p{L}\\p{N}_’\\x27-])'+escaped+'(?![\\p{L}\\p{N}_’\\x27-])','u').test(normalize(context));
}
export function normalizeCollocation(input:CollocationInput){
  const phrase=input.phrase.trim(),meaning=input.meaning.trim(),kind=input.kind;
  if(!phrase||phrase.length>200||!meaning||meaning.length>1000||!['collocation','fixed','phrasal','pattern'].includes(kind))throw new BadRequestException('请填写有效的搭配、具体含义和类型');
  const fingerprint=createHash('sha256').update(JSON.stringify([normalize(phrase),normalize(meaning),kind])).digest('hex');
  return {phrase,meaning,kind,fingerprint};
}
async function lockSense(tx:Prisma.TransactionClient,wordId:string,senseId:string){
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${senseId} AND "wordId" = ${wordId} FOR UPDATE`;
  const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId,archivedAt:null},select:{fingerprint:true}});
  if(!sense)throw new ConflictException('义项不存在或已归档，请重新读取');
  return sense;
}
async function sourceData(tx:Prisma.TransactionClient,senseId:string,senseFingerprint:string,phrase:string,sourceExampleId?:string){
  if(!sourceExampleId)return {sourceExampleId:null,sourceText:null};
  const source=await tx.wordSenseExample.findFirst({where:{id:sourceExampleId,senseId,senseFingerprint,archivedAt:null},select:{id:true,text:true}});
  if(!source||!containsPhrase(source.text,phrase))throw new BadRequestException('出处必须属于当前有效义项且包含完整搭配原文；可取消出处后手动保存');
  return {sourceExampleId:source.id,sourceText:source.text};
}
export async function readCollocations(db:PrismaClient,wordId:string,senseId:string){
  return db.$transaction(async tx=>{
    const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId},select:{fingerprint:true,archivedAt:true,part:true,word:{select:{text:true}}}});
    if(!sense)throw new NotFoundException('义项不存在');
    const [items,sources,groups]=await Promise.all([
      tx.wordSenseCollocation.findMany({where:{senseId,senseFingerprint:sense.fingerprint},orderBy:[{createdAt:'asc'},{id:'asc'}],include:{sourceExample:{select:{sourceKind:true,sourceLabel:true,sourceLocation:true,sourceLevel:true,archivedAt:true}}}}),
      tx.wordSenseExample.findMany({where:{senseId,senseFingerprint:sense.fingerprint,archivedAt:null},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,text:true}}),
      tx.wordSenseCollocationQuiz.groupBy({by:['collocationId','collocationVersion','collocationFingerprint','senseFingerprint','mode','correct'],where:{collocation:{senseId,senseFingerprint:sense.fingerprint},answeredAt:{not:null},correct:{not:null}},_count:{_all:true},_max:{answeredAt:true}})
    ]);
    const candidates=sense.archivedAt?[]:suggestChunks({word:sense.word.text,part:sense.part,sources,existing:items.map(row=>row.phrase)},containsPhrase);
    return {fingerprint:sense.fingerprint,archived:!!sense.archivedAt,...summarizeCollocationDiagnostics(items,groups,!!sense.archivedAt,new Date()),sources,candidates,candidateScanLimited:sources.length>100};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function saveCollocation(db:PrismaClient,wordId:string,senseId:string,input:CollocationInput&{senseFingerprint:string},edit?:{id:string;version:number}){
  const data=normalizeCollocation(input);
  try{return await db.$transaction(async tx=>{
    const sense=await lockSense(tx,wordId,senseId);
    if(sense.fingerprint!==input.senseFingerprint)throw new ConflictException('义项释义已变化，请重新读取');
    const scope={senseId,senseFingerprint:sense.fingerprint};
    const old=edit?await tx.wordSenseCollocation.findFirst({where:{...scope,id:edit.id,version:edit.version,archivedAt:null}}):null;
    if(edit&&!old)throw new ConflictException('搭配已修改或归档，请重新读取');
    const source=old&&old.sourceExampleId===(input.sourceExampleId||null)&&normalize(old.phrase)===normalize(data.phrase)
      ?{sourceExampleId:old.sourceExampleId,sourceText:old.sourceText}:await sourceData(tx,senseId,sense.fingerprint,data.phrase,input.sourceExampleId);
    if(edit){
      const changed=await tx.wordSenseCollocation.updateMany({where:{...scope,id:edit.id,version:edit.version,archivedAt:null},data:{...data,...source,version:{increment:1},...(old&&old.fingerprint!==data.fingerprint?{mastery:Mastery.NEW,reviewCard:Prisma.DbNull,reviewDueAt:null,reviewVersion:{increment:1},...(normalize(old.phrase)!==normalize(data.phrase)?{corpusEvidence:Prisma.DbNull}:{})}:{})}});
      if(!changed.count)throw new ConflictException('搭配已变化，请重新读取');
    }else await tx.wordSenseCollocation.create({data:{...scope,...data,...source}});
    return {ok:true};
  })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('相同搭配及含义已存在（含归档），请修改或恢复');throw e}
}
export async function archiveCollocation(db:PrismaClient,wordId:string,senseId:string,id:string,input:{senseFingerprint:string;version:number;archived:boolean}){
  return db.$transaction(async tx=>{
    const sense=await lockSense(tx,wordId,senseId);
    if(sense.fingerprint!==input.senseFingerprint)throw new ConflictException('义项释义已变化，请重新读取');
    const changed=await tx.wordSenseCollocation.updateMany({where:{id,senseId,senseFingerprint:sense.fingerprint,version:input.version,archivedAt:input.archived?null:{not:null}},data:{archivedAt:input.archived?new Date():null,version:{increment:1}}});
    if(!changed.count)throw new ConflictException('搭配已变化，请重新读取');
    return {ok:true};
  });
}

export async function setCollocationMastery(db:PrismaClient,wordId:string,senseId:string,id:string,input:{senseFingerprint:string;version:number;mastery:Mastery}){
 return db.$transaction(async tx=>{
  const current=await lockSense(tx,wordId,senseId);
  if(current.fingerprint!==input.senseFingerprint)throw new ConflictException('义项已变化');
  const changed=await tx.wordSenseCollocation.updateMany({where:{id,senseId,senseFingerprint:current.fingerprint,archivedAt:null,version:input.version},data:{mastery:input.mastery}});
  if(!changed.count)throw new ConflictException('搭配已变化，请刷新');
  return {ok:true};
 });
}

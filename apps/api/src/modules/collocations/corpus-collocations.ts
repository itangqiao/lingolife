import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from '../story/story-forms';
import { collocationSource } from './oanc-collocation-import';
import { normalizeCollocation } from '../vocabulary/senses/sense-collocations';
export async function readCorpusCollocations(db:PrismaClient,id:string,requested:unknown){
 if(requested!==undefined&&(typeof requested!=='string'||!/^oanc-collocations-v1-[a-f0-9]{64}$/.test(requested)))throw new BadRequestException('无效搭配快照');
 return db.$transaction(async tx=>{
  const word=await tx.word.findUnique({where:{id},select:{text:true,normalized:true}});
  if(!word)throw new NotFoundException('词汇不存在');
  const snapshot=typeof requested==='string'?await tx.corpusCollocationSnapshot.findUnique({where:{id:requested}}):await tx.corpusCollocationSnapshot.findFirst({where:{sourceKey:collocationSource.sourceKey},orderBy:[{importedAt:'desc'},{id:'asc'}]});
  if(requested!==undefined&&!snapshot)throw new NotFoundException('搭配快照不存在');
  const groups=snapshot?await tx.lexemeCorpusCollocation.findMany({where:{snapshotId:snapshot.id,lexemeKey:normalizeStoryTerm(word.normalized)},orderBy:{pos:'asc'},select:{headword:true,pos:true,frequency:true,partners:true}}):[];
  return {wordText:word.text,snapshot,groups};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}

export type CorpusSave={snapshotId:string;pos:string;relation:string;partner:string;senseId:string;phrase:string;meaning:string};
export function saveCorpusCollocationInTransaction(tx:Prisma.TransactionClient,wordId:string,input:CorpusSave,expectedFingerprint:string,skipDuplicate:true):Promise<number>;
export function saveCorpusCollocationInTransaction(tx:Prisma.TransactionClient,wordId:string,input:CorpusSave):Promise<Prisma.WordSenseCollocationGetPayload<{}>>;
export async function saveCorpusCollocationInTransaction(tx:Prisma.TransactionClient,wordId:string,input:CorpusSave,expectedFingerprint?:string,skipDuplicate=false){
 const data=normalizeCollocation({phrase:input.phrase,meaning:input.meaning,kind:'collocation'});
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${input.senseId} AND "wordId" = ${wordId} FOR UPDATE`;
  const sense=await tx.wordSense.findFirst({where:{id:input.senseId,wordId,archivedAt:null},select:{id:true,fingerprint:true,word:{select:{normalized:true}}}});
  if(!sense||expectedFingerprint!==undefined&&sense.fingerprint!==expectedFingerprint)throw new ConflictException('请选择当前有效个人义项，或重新核对已变化的义项');
  const group=await tx.lexemeCorpusCollocation.findUnique({where:{snapshotId_lexemeKey_pos:{snapshotId:input.snapshotId,lexemeKey:normalizeStoryTerm(sense.word.normalized),pos:input.pos}},include:{snapshot:true}});
  if(!group)throw new NotFoundException('语料搭配证据不存在');
  const partners=group.partners as unknown as {relation:string;items:{partner:string;count:number;logDice:number;rank:number}[]}[];
  const pair=partners.find(r=>r.relation===input.relation)?.items.find(p=>p.partner===input.partner);
  if(!pair)throw new NotFoundException('语料关联词不存在');
  // User supplies an actual expression and meaning; preserve the original association independently.
  const record={senseId:sense.id,senseFingerprint:sense.fingerprint,...data,corpusEvidence:{snapshotId:group.snapshotId,sourceUrl:group.snapshot.sourceUrl,headword:group.headword,pos:group.pos,relation:input.relation,...pair}};
  if(skipDuplicate)return (await tx.wordSenseCollocation.createMany({data:[record],skipDuplicates:true})).count;
  return tx.wordSenseCollocation.create({data:record});
}
export async function saveCorpusCollocation(db:PrismaClient,wordId:string,input:CorpusSave){
 try{return await db.$transaction(tx=>saveCorpusCollocationInTransaction(tx,wordId,input))}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('相同搭配已存在（含归档）');throw e}
}

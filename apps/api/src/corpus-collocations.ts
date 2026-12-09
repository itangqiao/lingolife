import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from './story-forms';
import { collocationSource } from './oanc-collocation-import';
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

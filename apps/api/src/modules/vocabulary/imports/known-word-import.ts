import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Mastery, Prisma, PrismaClient } from '@prisma/client';
import { parseCsv } from './vocabulary-profile-import';
import { normalizeStoryTerm } from '../../story/story-forms';
import { applyBankPlan } from './exam-wordlist-import';
export type KnownInput={text:string;format:'txt'|'csv'|'tsv';column:number;header:boolean;sourceName:string};
export function planKnownWords(input:KnownInput){
 if(input.text.length>2000000)throw new BadRequestException('熟词文件超过 2 MB 字符限制');
 let rows:string[][];
 try{rows=input.format==='csv'?parseCsv(input.text.replace(/^\uFEFF/,'')):input.text.replace(/^\uFEFF/,'').split(/\r?\n/u).filter(x=>x.trim()).map(l=>input.format==='tsv'?l.split('\t'):[l])}catch{throw new BadRequestException('CSV 格式错误，请检查引号')}
 if(input.header)rows=rows.slice(1);
 if(!rows.length||rows.length>30000)throw new BadRequestException('请提供 1–30000 行熟词');
 const keys=new Set<string>(),invalid:{row:number;value:string}[]=[];let invalidCount=0,duplicates=0;
 for(const [i,row] of rows.entries()){
  const raw=row[input.column]??'',key=normalizeStoryTerm(raw);
  if(key.length>200||!(/^[a-z]+(?:[-'][a-z]+)*(?: [a-z]+(?:[-'][a-z]+)*)*$/.test(key))){invalidCount++;if(invalid.length<20)invalid.push({row:i+1+Number(input.header),value:raw.slice(0,100)});continue}
  if(keys.has(key))duplicates++;keys.add(key);
 }
 const words=[...keys].sort(),id=createHash('sha256').update(JSON.stringify({format:'known-v1',words})).digest('hex');
 return {id,words,invalid,invalidCount,duplicates,total:rows.length};
}
export async function previewKnownWords(db:PrismaClient,input:KnownInput){
 const plan=planKnownWords(input);
 const all=await db.word.findMany({select:{normalized:true,mastery:true}});
 const map=new Map(all.map(w=>[w.normalized,w.mastery]));
 const existing=plan.words.filter(w=>map.has(w)).length;
 const previous=await db.knownVocabularyImport.findUnique({where:{id:plan.id},select:{itemCount:true}});
 // A replay is a no-op, even if the learner has changed mastery since the first import.
 const promote=previous?0:plan.words.filter(w=>map.get(w)==='NEW').length;
 const create=previous?0:plan.words.length-existing;
 const unchanged=previous?.itemCount??(existing-promote);
 return {id:plan.id,total:plan.total,unique:plan.words.length,duplicates:plan.duplicates,invalid:plan.invalid,invalidCount:plan.invalidCount,existing,promote,create,unchanged,sample:plan.words.slice(0,20),alreadyImported:!!previous};
}
export async function applyKnownWords(db:PrismaClient,input:KnownInput&{id:string;confirmed:boolean}){
 const plan=planKnownWords(input);
 if(input.confirmed!==true||plan.id!==input.id||plan.invalidCount||!plan.words.length)throw new BadRequestException('请核对全部行并确认只包含已认识的词，重新预览');
 return db.$transaction(async tx=>{
  const existing=await tx.knownVocabularyImport.findUnique({where:{id:plan.id}});
  if(existing)return {id:existing.id,replayed:true,created:0,promoted:0,unchanged:existing.itemCount};
  const before=new Map<string,Mastery>();
  for(let i=0;i<plan.words.length;i+=500){
   const rows=await tx.word.findMany({where:{normalized:{in:plan.words.slice(i,i+500)}},select:{normalized:true,mastery:true}});
   for(const row of rows)before.set(row.normalized,row.mastery);
  }
  await applyBankPlan(tx,{banks:[{name:'已认识词汇 · 欧路/文件 ['+plan.id+']',words:plan.words}]});
  await tx.knownVocabularyImport.create({data:{id:plan.id,sourceName:input.sourceName.trim().slice(0,255)||'用户熟词文件',itemCount:plan.words.length}});
  let created=0,promoted=0,unchanged=0;
  for(let i=0;i<plan.words.length;i+=500){
   const keys=plan.words.slice(i,i+500);
   const rows=await tx.word.findMany({where:{normalized:{in:keys}},select:{id:true,normalized:true,mastery:true}});
   await tx.word.updateMany({where:{normalized:{in:keys},mastery:Mastery.NEW},data:{mastery:Mastery.PASSIVE}});
   await tx.wordBreadthState.deleteMany({where:{wordId:{in:rows.map(r=>r.id)}}});
   await tx.knownVocabularyImportEntry.createMany({data:rows.map(r=>{
    const old=before.get(r.normalized)??null;
    if(!old)created++;else if(old==='NEW')promoted++;else unchanged++;
    return {importId:plan.id,wordId:r.id,normalized:r.normalized,before:old,after:r.mastery==='NEW'?Mastery.PASSIVE:r.mastery};
   })});
  }
  return {id:plan.id,replayed:false,created,promoted,unchanged};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:180000});
}

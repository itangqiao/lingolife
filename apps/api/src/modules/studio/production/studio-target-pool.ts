import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {levels,rankTargets,recommendTargets,visibleTargetRows,type Level,type PoolWord} from '../studio-i-plus-one';
const poolLimit=20000;
async function loadBankPool(db:PrismaClient,bankId:string){
 const bank=await db.bank.findUnique({where:{id:bankId},select:{id:true,name:true}});
 if(!bank)throw new NotFoundException('词库不存在');
 const now=new Date();
 const words=await db.word.findMany({where:{banks:{some:{bankId:bank.id}},mastery:{in:['NEW','PASSIVE','LEARNING']},meaning:{not:''}},orderBy:{id:'asc'},take:poolLimit+1,select:{id:true,text:true,meaning:true,part:true,mastery:true,lexemeKey:true,normalized:true,reviewSchedule:{select:{dueAt:true}},breadthState:{select:{dueAt:true}}}});
 const sampled=words.slice(0,poolLimit),keys=[...new Set(sampled.map(w=>w.lexemeKey||w.normalized))];
 const snapshot=await db.vocabularyFrequencySnapshot.findFirst({orderBy:[{importedAt:'desc'},{id:'desc'}],select:{id:true,sourceKey:true}});
 const profile=new Map<string,string[]>(),senses=new Map<string,{meaning:string;cefr:string|null}[]>(),frequencies=new Map<string,number>();
 for(let i=0;i<keys.length;i+=1000){
  const chunk=keys.slice(i,i+1000);
  const [p,s,f]=await Promise.all([
   db.lexemeProfile.findMany({where:{lexemeKey:{in:chunk}},select:{lexemeKey:true,cefr:true}}),
   db.lexemeSense.findMany({where:{lexemeKey:{in:chunk},reviewedAt:{not:null},cefr:{not:null},evidence:{not:null},source:{not:null}},select:{lexemeKey:true,meaning:true,cefr:true,evidence:true,source:true}}),
   snapshot?db.lexemeFrequency.findMany({where:{snapshotId:snapshot.id,lexemeKey:{in:chunk}},select:{lexemeKey:true,rank:true}}):Promise.resolve([])
  ]);
  for(const row of p)profile.set(row.lexemeKey,[...(profile.get(row.lexemeKey)||[]),row.cefr]);
  for(const row of s)if(row.evidence?.trim()&&row.source?.trim())senses.set(row.lexemeKey,[...(senses.get(row.lexemeKey)||[]),row]);
  for(const row of f)frequencies.set(row.lexemeKey,row.rank);
 }
 const normalize=(v:string)=>v.normalize('NFKC').trim().replace(/\s+/gu,' ');
 const rows:PoolWord[]=sampled.map(w=>{
  const key=w.lexemeKey||w.normalized,reviewedLevels=(senses.get(key)||[]).filter(s=>s.cefr&&normalize(s.meaning)===normalize(w.meaning)).map(s=>s.cefr!);
  return {id:w.id,text:w.text,meaning:w.meaning,part:w.part,mastery:w.mastery,due:[w.reviewSchedule?.dueAt,w.breadthState?.dueAt].some(date=>date&&date<=now),reviewedLevels,profileLevels:profile.get(key)||[],frequencyRank:frequencies.get(key)??null};
 });
 return {bank,rows,limited:words.length>poolLimit,frequencySource:snapshot?.sourceKey??null};
}
async function loadTargetPool(db:PrismaClient,raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('目标词参数无效');
 const x=raw as {bankId?:unknown;level?:unknown;includeUnknown?:unknown;limit?:unknown};
 if(typeof x.bankId!=='string'||!x.bankId.trim()||x.bankId.length>100||!levels.includes(x.level as Level)||typeof x.includeUnknown!=='boolean'||typeof x.limit!=='number'||!Number.isInteger(x.limit)||x.limit<1||x.limit>16)throw new BadRequestException('请选择词库、等级及目标词数量');
 const {bank,rows,limited,frequencySource}=await loadBankPool(db,x.bankId);
 const ranked=rankTargets(rows,x.level as Level,x.includeUnknown),recommended=recommendTargets(ranked,x.limit);
 const verified=ranked.filter(w=>w.level!==null),unverified=ranked.filter(w=>w.level===null);
 return {ranked,preview:{bank,level:x.level,scanned:rows.length,limited,eligible:ranked.length,verified:verified.length,unverified:unverified.length,frequencySource,recommended:recommended.map(w=>w.id),rows:visibleTargetRows(ranked,recommended),notice:'词级掌握记录与词表等级仅为选词线索。已审核义项要求释义精确一致；词表等级可能存在语境差异。未确认等级不自动选中，较高等级词排除。'}};
}

export async function readStudioTargetPool(db:PrismaClient,raw:unknown){return (await loadTargetPool(db,raw)).preview}
export async function readVerifiedTargetPool(db:PrismaClient,bankId:string,level:Level){return (await loadTargetPool(db,{bankId,level,limit:10,includeUnknown:false})).ranked}

export async function readRoadmapTargetPool(db:PrismaClient,bankId:string){
 const {bank,rows,limited}=await loadBankPool(db,bankId);
 const verified=levels.flatMap(level=>rankTargets(rows,level).filter(w=>w.level===level));
 const eligible=verified.filter(w=>w.text.length<=100&&w.meaning.length<=180&&w.part.length<=50);
 return {bank,eligible,scanned:rows.length,unresolved:rows.length-verified.length,oversized:verified.length-eligible.length,limited};
}

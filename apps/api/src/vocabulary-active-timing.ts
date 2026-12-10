import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
type Sample={kind:'review'|'breadth';id:string;wordId:string;milliseconds:number};
export function parseActiveSamples(raw:unknown):Sample[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>100)throw new BadRequestException('每批计时须为1至100条');
 const keys=new Set<string>();
 return raw.map(value=>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw new BadRequestException('无效计时样本');
  const s=value as Partial<Sample>;
  if((s.kind!=='review'&&s.kind!=='breadth')||typeof s.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.id)||typeof s.wordId!=='string'||!s.wordId.trim()||s.wordId.length>200||typeof s.milliseconds!=='number'||!Number.isSafeInteger(s.milliseconds)||s.milliseconds<1000||s.milliseconds>3600000)throw new BadRequestException('无效计时样本');
  const key=s.kind+':'+s.id;if(keys.has(key))throw new BadRequestException('重复计时样本');keys.add(key);
  return {kind:s.kind,id:s.id,wordId:s.wordId,milliseconds:s.milliseconds};
 });
}
export async function syncActiveSamples(db:PrismaClient,raw:unknown){
 const samples=parseActiveSamples(raw).sort((a,b)=>(a.kind+':'+a.id).localeCompare(b.kind+':'+b.id));
 return db.$transaction(async tx=>{
  let saved=0,existing=0,unmatched=0,conflicting=0;
  for(const s of samples){
   const where={id:s.id,wordId:s.wordId};
   const changed=s.kind==='review'?await tx.practiceAttempt.updateMany({where:{...where,kind:'review',activeMillis:null},data:{activeMillis:s.milliseconds}}):await tx.wordBreadthDecision.updateMany({where:{...where,action:{in:['known','later']},activeMillis:null},data:{activeMillis:s.milliseconds}});
   if(changed.count){saved++;continue}
   const event=s.kind==='review'?await tx.practiceAttempt.findFirst({where:{...where,kind:'review'},select:{activeMillis:true}}):await tx.wordBreadthDecision.findFirst({where:{...where,action:{in:['known','later']}},select:{activeMillis:true}});
   if(!event)unmatched++;else if(event.activeMillis===s.milliseconds)existing++;else conflicting++;
  }
  return {saved,existing,unmatched,conflicting};
 },{timeout:15000});
}

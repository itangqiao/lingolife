import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
export type ExpansionKind='sense'|'collocation'|'phrase';
type Item={id:string;wordId:string;headword:string;text:string;meaning:string;part:string;example:string;kind:ExpansionKind;category:string;rank:number|null;senseId?:string;senseFingerprint?:string;fingerprint?:string;version?:number};
export function expansionKind(raw:unknown):ExpansionKind{
 if(raw==='sense'||raw==='collocation'||raw==='phrase')return raw;
 throw new BadRequestException('无效速览类型');
}
export function sortExpansion<T extends {rank:number|null;headword:string;id:string}>(items:T[]){
 return [...items].sort((a,b)=>(a.rank??Infinity)-(b.rank??Infinity)||a.headword.localeCompare(b.headword)||a.id.localeCompare(b.id));
}
export async function expansionQueue(db:PrismaClient,raw:{kind:unknown;snapshotId?:unknown;band?:unknown;category?:unknown;multiOnly?:unknown}){
 const kind=expansionKind(raw.kind),category=raw.category??'all';
 if(typeof category!=='string'||!['all','collocation','fixed','phrasal','pattern'].includes(category))throw new BadRequestException('无效搭配类型');
 const multiOnly=raw.multiOnly??'true';
 if(multiOnly!=='true'&&multiOnly!=='false')throw new BadRequestException('无效义项范围');
 const snapshotId=raw.snapshotId??'';
 if(typeof snapshotId!=='string'||(snapshotId&&!/^[a-z0-9-]{1,128}$/.test(snapshotId)))throw new BadRequestException('无效词频来源');
 const band=raw.band===undefined?1:Number(raw.band);
 if(!Number.isInteger(band)||band<1||band>10)throw new BadRequestException('无效梯度');
 return db.$transaction(async tx=>{
  const rank=new Map<string,number>();
  if(snapshotId&&kind!=='phrase'){
   const snapshot=await tx.vocabularyFrequencySnapshot.findUnique({where:{id:snapshotId}});
   if(!snapshot||snapshot.unit!=='lemma')throw new NotFoundException('书面词头快照不存在');
   const entries=await tx.lexemeFrequency.findMany({where:{snapshotId,rank:{gte:(band-1)*1000+1,lte:band*1000}},select:{lexemeKey:true,rank:true}});
   for(const e of entries)rank.set(e.lexemeKey,e.rank);
  }
  const scope:Prisma.WordWhereInput=snapshotId&&kind!=='phrase'?{normalized:{in:[...rank.keys()]}}:{};
  const items:Item[]=[];
  if(kind==='sense'){
   const rows=await tx.wordSense.findMany({where:{archivedAt:null,mastery:'NEW',word:scope},select:{id:true,wordId:true,part:true,meaning:true,example:true,fingerprint:true,word:{select:{text:true,normalized:true,_count:{select:{personalSenses:{where:{archivedAt:null}}}}}}}});
   for(const s of rows)if((multiOnly==='false'||s.word._count.personalSenses>=2)&&s.meaning.trim())items.push({id:s.id,wordId:s.wordId,headword:s.word.text,text:s.word.text,meaning:s.meaning,part:s.part,example:s.example,kind,category:'义项',rank:rank.get(s.word.normalized)??null,senseId:s.id,senseFingerprint:s.fingerprint});
  }else if(kind==='collocation'){
   const rows=await tx.wordSenseCollocation.findMany({where:{archivedAt:null,mastery:'NEW',...(category==='all'?{}:{kind:category}),sense:{archivedAt:null,word:scope}},select:{id:true,phrase:true,meaning:true,kind:true,version:true,fingerprint:true,senseFingerprint:true,sourceText:true,sense:{select:{id:true,wordId:true,part:true,fingerprint:true,word:{select:{text:true,normalized:true}}}}}});
   for(const c of rows)if(c.senseFingerprint===c.sense.fingerprint&&c.meaning.trim())items.push({id:c.id,wordId:c.sense.wordId,headword:c.sense.word.text,text:c.phrase,meaning:c.meaning,part:c.sense.part,example:c.sourceText??'',kind,category:c.kind,rank:rank.get(c.sense.word.normalized)??null,senseId:c.sense.id,senseFingerprint:c.senseFingerprint,fingerprint:c.fingerprint,version:c.version});
  }else{
   const rows=await tx.word.findMany({where:{mastery:'NEW',text:{contains:' '}},select:{id:true,text:true,meaning:true,part:true,example:true,breadthState:{select:{dueAt:true}}}});
   const now=new Date();
   for(const w of rows)if(w.meaning.trim()&&(!w.breadthState?.dueAt||w.breadthState.dueAt<=now))items.push({id:w.id,wordId:w.id,headword:w.text,text:w.text,meaning:w.meaning,part:w.part,example:w.example,kind,category:'独立短语',rank:null});
  }
  return {kind,total:items.length,items:sortExpansion(items).slice(0,100)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function confirmExpansion(db:PrismaClient,kind:ExpansionKind,id:string,input:{senseId:string;senseFingerprint:string;fingerprint?:string;version?:number}){
 if(kind==='phrase')throw new BadRequestException('独立短语使用词汇学习接口');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${input.senseId} FOR UPDATE`;
  const sense=await tx.wordSense.findFirst({where:{id:input.senseId,archivedAt:null,fingerprint:input.senseFingerprint},select:{id:true,mastery:true,meaning:true}});
  if(!sense)throw new ConflictException('义项已变化，请重新读取');
  if(kind==='sense'){
   if(id!==sense.id||!sense.meaning.trim())throw new ConflictException('义项不匹配或缺少释义');
   const changed=await tx.wordSense.updateMany({where:{id,mastery:'NEW',archivedAt:null,fingerprint:input.senseFingerprint},data:{mastery:'PASSIVE'}});
   return {ok:true,promoted:changed.count===1};
  }else{
   if(!Number.isInteger(input.version)||!input.fingerprint)throw new BadRequestException('缺少搭配版本或内容指纹');
   const match={id,senseId:sense.id,senseFingerprint:input.senseFingerprint,version:input.version,fingerprint:input.fingerprint,archivedAt:null};
   const item=await tx.wordSenseCollocation.findFirst({where:match,select:{mastery:true,meaning:true}});
   if(!item||!item.meaning.trim())throw new ConflictException('搭配已变化，请重新读取');
   const changed=await tx.wordSenseCollocation.updateMany({where:{...match,mastery:'NEW'},data:{mastery:'PASSIVE'}});
   return {ok:true,promoted:changed.count===1};
  }
 });
}

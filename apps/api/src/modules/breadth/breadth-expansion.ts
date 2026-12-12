import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { dayWindow, nextDefer } from './breadth-learning';
import { specialtyDailyProgress, specialtyTarget } from './breadth-schedule-rules';
import {senseGapScope,familiarRankedSense,prioritizeScheduledSenses} from '../vocabulary/senses/sense-gap';
export type ExpansionKind='sense'|'collocation'|'phrase';
type Item={id:string;wordId:string;headword:string;text:string;meaning:string;part:string;example:string;kind:ExpansionKind;category:string;rank:number|null;familiarRanked?:boolean;senseId?:string;senseFingerprint?:string;fingerprint?:string;version?:number;dueAt?:Date|null};
export function expansionKind(raw:unknown):ExpansionKind{
 if(raw==='sense'||raw==='collocation'||raw==='phrase')return raw;
 throw new BadRequestException('无效速览类型');
}
export function sortExpansion<T extends {rank:number|null;headword:string;id:string;dueAt?:Date|null}>(items:T[]){
 return [...items].sort((a,b)=>Number(!a.dueAt)-Number(!b.dueAt)||(a.rank??Infinity)-(b.rank??Infinity)||a.headword.localeCompare(b.headword)||a.id.localeCompare(b.id));
}
export async function expansionQueue(db:PrismaClient,raw:{kind:unknown;snapshotId?:unknown;band?:unknown;category?:unknown;multiOnly?:unknown;knownOnly?:unknown;ids?:unknown;scheduled?:unknown},now=new Date()){
 const kind=expansionKind(raw.kind),category=raw.category??'all';
 if(typeof category!=='string'||!['all','collocation','fixed','phrasal','pattern'].includes(category))throw new BadRequestException('无效搭配类型');
 const multiOnly=raw.multiOnly??'true';
 if(multiOnly!=='true'&&multiOnly!=='false')throw new BadRequestException('无效义项范围');
 const snapshotId=raw.snapshotId??'';
 if(typeof snapshotId!=='string'||(snapshotId&&!/^[a-z0-9-]{1,128}$/.test(snapshotId)))throw new BadRequestException('无效词频来源');
 const ids=raw.ids===undefined?null:typeof raw.ids==='string'?raw.ids.split(','):[];
 if(ids&&(!ids.length||ids.length>100||new Set(ids).size!==ids.length||ids.some(id=>!id||id.length>200)))throw new BadRequestException('无效专项续学标识');
 const scheduled=raw.scheduled??'false';
 if(scheduled!=='true'&&scheduled!=='false'||scheduled==='true'&&(kind==='phrase'||!!snapshotId))throw new BadRequestException('无效专项计划范围');
 const knownOnly=raw.knownOnly??'false';
 if(knownOnly!=='false'&&knownOnly!=='true'||knownOnly==='true'&&(kind!=='sense'||scheduled==='true'))throw new BadRequestException('无效已认识词头范围');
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
  let gapSummary:ReturnType<typeof senseGapScope>['summary']|null=null;
  if(scheduled==='true'){
   const snapshot=await tx.vocabularyFrequencySnapshot.findFirst({where:{unit:'lemma',sourceKey:'lingevo-oanc-written'},orderBy:[{importedAt:'desc'},{id:'asc'}],select:{entries:{where:{rank:{lte:10000}},select:{lexemeKey:true,rank:true}}}});
   for(const e of snapshot?.entries??[])rank.set(e.lexemeKey,e.rank);
  }
  if(kind==='sense'){
   const rows=await tx.wordSense.findMany({where:{archivedAt:null,mastery:'NEW',word:scope,...(ids?{id:{in:ids}}:{})},select:{id:true,breadthDueAt:true,breadthDeferKey:true,wordId:true,part:true,meaning:true,example:true,fingerprint:true,word:{select:{text:true,normalized:true,mastery:true,_count:{select:{personalSenses:{where:{archivedAt:null}}}}}}}});
   const gaps=senseGapScope(rows.map(s=>({s,id:s.id,wordId:s.wordId,wordMastery:s.word.mastery,meaning:s.meaning,activeSenses:s.word._count.personalSenses,dueAt:s.breadthDeferKey===s.fingerprint?s.breadthDueAt:null})),multiOnly==='true',knownOnly==='true',now);
   if(!ids&&scheduled==='false')gapSummary=gaps.summary;
   for(const {s,dueAt} of gaps.items)items.push({dueAt,id:s.id,wordId:s.wordId,headword:s.word.text,text:s.word.text,meaning:s.meaning,part:s.part,example:s.example,kind,category:'义项',rank:rank.get(s.word.normalized)??null,familiarRanked:familiarRankedSense(s.word.mastery,rank.get(s.word.normalized)??null),senseId:s.id,senseFingerprint:s.fingerprint});
  }else if(kind==='collocation'){
   const rows=await tx.wordSenseCollocation.findMany({where:{archivedAt:null,mastery:'NEW',...(category==='all'?{}:{kind:category}),sense:{archivedAt:null,word:scope},...(ids?{id:{in:ids}}:{})},select:{id:true,breadthDueAt:true,breadthDeferKey:true,phrase:true,meaning:true,kind:true,version:true,fingerprint:true,senseFingerprint:true,sourceText:true,sense:{select:{id:true,wordId:true,part:true,fingerprint:true,word:{select:{text:true,normalized:true}}}}}});
   for(const c of rows){const dueAt=c.breadthDeferKey===collocationKey(c.senseFingerprint,c.fingerprint,c.version)?c.breadthDueAt:null;if(c.senseFingerprint===c.sense.fingerprint&&c.meaning.trim()&&(!dueAt||dueAt<=now))items.push({dueAt,id:c.id,wordId:c.sense.wordId,headword:c.sense.word.text,text:c.phrase,meaning:c.meaning,part:c.sense.part,example:c.sourceText??'',kind,category:c.kind,rank:rank.get(c.sense.word.normalized)??null,senseId:c.sense.id,senseFingerprint:c.senseFingerprint,fingerprint:c.fingerprint,version:c.version});}
  }else{
   const rows=await tx.word.findMany({where:{mastery:'NEW',text:{contains:' '},...(ids?{id:{in:ids}}:{})},select:{id:true,text:true,meaning:true,part:true,example:true,breadthState:{select:{dueAt:true}}}});
   for(const w of rows)if(w.meaning.trim()&&(!w.breadthState?.dueAt||w.breadthState.dueAt<=now))items.push({dueAt:w.breadthState?.dueAt??null,id:w.id,wordId:w.id,headword:w.text,text:w.text,meaning:w.meaning,part:w.part,example:w.example,kind,category:'独立短语',rank:null});
  }
  let available=items,limit=100,progress:ReturnType<typeof specialtyDailyProgress>|null=null;
  if(scheduled==='true'&&kind!=='phrase'){
   const events=await tx.expansionBreadthDecision.findMany({where:{kind,createdAt:{gte:new Date(dayWindow(now).start.getTime()-7*86400000),lte:now}},select:{kind:true,entityId:true,action:true,createdAt:true}});
   progress=specialtyDailyProgress(kind,events,now);const done=new Set(progress.handledIds);available=items.filter(i=>!done.has(i.id));limit=specialtyTarget(progress.left,available.length);
  }
  const ordered=sortExpansion(available);
  const selected=(scheduled==='true'&&kind==='sense'?prioritizeScheduledSenses(ordered):ordered).slice(0,limit);
  const senseContexts=kind==='sense'&&selected.length?await tx.word.findMany({where:{id:{in:[...new Set(selected.map(item=>item.wordId))]}},select:{id:true,personalSenses:{where:{archivedAt:null,mastery:{in:['PASSIVE','LEARNING','ACTIVE']}},orderBy:[{part:'asc'},{id:'asc'}],take:6,select:{id:true,part:true,meaning:true,example:true,mastery:true}},_count:{select:{personalSenses:{where:{archivedAt:null,mastery:{in:['PASSIVE','LEARNING','ACTIVE']}}}}}}}):[];
  return {kind,total:available.length,due:available.filter(i=>!!i.dueAt).length,items:selected,progress,gapSummary,senseContexts:senseContexts.map(word=>({wordId:word.id,knownCount:word._count.personalSenses,known:word.personalSenses}))};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
const collocationKey=(sense:string,content:string,version:number)=>JSON.stringify([sense,content,version]);
const clearDefer={breadthDueAt:null,breadthDeferCount:0,breadthDeferKey:null,breadthDeferRequestId:null};
export async function confirmExpansion(db:PrismaClient,kind:ExpansionKind,id:string,input:{senseId:string;senseFingerprint:string;fingerprint?:string;version?:number},now=new Date()){
 if(kind==='phrase')throw new BadRequestException('独立短语使用词汇学习接口');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${input.senseId} FOR UPDATE`;
  const sense=await tx.wordSense.findFirst({where:{id:input.senseId,archivedAt:null,fingerprint:input.senseFingerprint},select:{id:true,mastery:true,meaning:true}});
  if(!sense)throw new ConflictException('义项已变化，请重新读取');
  if(kind==='sense'){
   if(id!==sense.id||!sense.meaning.trim())throw new ConflictException('义项不匹配或缺少释义');
   const changed=await tx.wordSense.updateMany({where:{id,mastery:'NEW',archivedAt:null,fingerprint:input.senseFingerprint},data:{mastery:'PASSIVE',...clearDefer}});
   if(changed.count===1)await tx.expansionBreadthDecision.create({data:{kind,entityId:id,action:'known',createdAt:now}});
   return {ok:true,promoted:changed.count===1};
  }else{
   if(!Number.isInteger(input.version)||!input.fingerprint)throw new BadRequestException('缺少搭配版本或内容指纹');
   const match={id,senseId:sense.id,senseFingerprint:input.senseFingerprint,version:input.version,fingerprint:input.fingerprint,archivedAt:null};
   const item=await tx.wordSenseCollocation.findFirst({where:match,select:{mastery:true,meaning:true}});
   if(!item||!item.meaning.trim())throw new ConflictException('搭配已变化，请重新读取');
   const changed=await tx.wordSenseCollocation.updateMany({where:{...match,mastery:'NEW'},data:{mastery:'PASSIVE',...clearDefer}});
   if(changed.count===1)await tx.expansionBreadthDecision.create({data:{kind,entityId:id,action:'known',createdAt:now}});
   return {ok:true,promoted:changed.count===1};
  }
 });
}

export async function deferExpansion(db:PrismaClient,kind:ExpansionKind,id:string,input:{senseId:string;senseFingerprint:string;fingerprint?:string;version?:number;requestId:string},now=new Date()){
 if(kind==='phrase')throw new BadRequestException('独立短语使用词汇学习接口');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${input.senseId} FOR UPDATE`;
  const sense=await tx.wordSense.findFirst({where:{id:input.senseId,archivedAt:null,fingerprint:input.senseFingerprint}});
  if(!sense)throw new ConflictException('义项已变化，请重新读取');
  const key=kind==='sense'?sense.fingerprint:collocationKey(sense.fingerprint,input.fingerprint??'',input.version??-1);
  const match={id,senseId:sense.id,senseFingerprint:sense.fingerprint,fingerprint:input.fingerprint,version:input.version,archivedAt:null};
  if(kind==='collocation'&&(!Number.isInteger(input.version)||!input.fingerprint))throw new BadRequestException('缺少搭配版本或指纹');
  const item=kind==='sense'?(id===sense.id?sense:null):await tx.wordSenseCollocation.findFirst({where:match});
  if(!item||item.mastery!=='NEW'||!item.meaning.trim())throw new ConflictException('学习项目已变化，请重新读取');
  const same=item.breadthDeferKey===key;
  if(same&&item.breadthDueAt&&(item.breadthDeferRequestId===input.requestId||item.breadthDueAt>now))return {ok:true,dueAt:item.breadthDueAt,replayed:true};
  const next=nextDefer(same?item.breadthDeferCount:0,now);
  const data={breadthDueAt:next.dueAt,breadthDeferCount:next.deferCount,breadthDeferKey:key,breadthDeferRequestId:input.requestId};
  const changed=kind==='sense'?await tx.wordSense.updateMany({where:{id,archivedAt:null,fingerprint:sense.fingerprint,mastery:'NEW'},data}):await tx.wordSenseCollocation.updateMany({where:{...match,mastery:'NEW'},data});
  if(!changed.count)throw new ConflictException('学习项目已变化，请重新读取');
  await tx.expansionBreadthDecision.create({data:{kind,entityId:id,action:'later',createdAt:now}});
  return {ok:true,dueAt:next.dueAt,replayed:false};
 });
}

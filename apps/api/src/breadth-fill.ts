import {BadRequestException,ConflictException} from '@nestjs/common';
import {Prisma,PrismaClient} from '@prisma/client';
import {blankFill,dictionaryFill,fillFields,type FillValues} from './breadth-fill-rules';
const wordSelect={id:true,text:true,normalized:true,mastery:true,meaning:true,part:true,phonetic:true} satisfies Prisma.WordSelect;
const refSelect={normalized:true,snapshotId:true,translation:true,part:true,phonetic:true,snapshot:{select:{sourceUrl:true,attribution:true}}} satisfies Prisma.DictionaryEntryReferenceSelect;
export async function readBreadthFill(db:PrismaClient,rawPage:unknown=1,now=new Date(),scope?:{snapshotId:unknown;band:unknown}){
 const page=Number(rawPage);
 if(!Number.isSafeInteger(page)||page<1||page>1000)throw new BadRequestException('无效补全页码');
 const scoped=scope&&(scope.snapshotId!==undefined||scope.band!==undefined);
 const band=Number(scope?.band);
 if(scoped&&(typeof scope?.snapshotId!=='string'||!scope.snapshotId||scope.snapshotId.length>128||!Number.isInteger(band)||band<1||band>10))throw new BadRequestException('无效词频补全范围');
 return db.$transaction(async tx=>{
  const selected=scoped?await tx.vocabularyFrequencySnapshot.findUnique({where:{id:scope!.snapshotId as string},select:{unit:true,entries:{where:{rank:{gte:(band-1)*1000+1,lte:band*1000}},select:{lexemeKey:true,rank:true}}}}):null;
  if(scoped&&selected?.unit!=='lemma')throw new BadRequestException('请选择书面词头快照');
  const wordWhere:Prisma.WordWhereInput={mastery:'NEW',meaning:'',...(selected?{normalized:{in:selected.entries.map(e=>e.lexemeKey)}}:{})};
  const [words,lookupRows,snapshot]=await Promise.all([
   tx.word.findMany({where:wordWhere,select:wordSelect}),
   tx.vocabularyEncounter.groupBy({by:['wordId'],where:{word:wordWhere,kind:{in:['reading_lookup','story_lookup']},createdAt:{gte:new Date(now.getTime()-30*86400000),lte:now}},_count:{_all:true}}),
   tx.vocabularyFrequencySnapshot.findFirst({where:{unit:'lemma',sourceKey:'lingevo-oanc-written'},orderBy:[{importedAt:'desc'},{id:'asc'}],select:{entries:{where:{rank:{lte:10000}},select:{lexemeKey:true,rank:true}}}})
  ]);
  const rank=new Map((selected?.entries??snapshot?.entries??[]).map(e=>[e.lexemeKey,e.rank])),lookups=new Map(lookupRows.map(e=>[e.wordId,e._count._all]));
  const sorted=words.map(w=>({...w,rank:rank.get(w.normalized)??null,lookups:lookups.get(w.id)??0})).sort((a,b)=>b.lookups-a.lookups||(a.rank??Infinity)-(b.rank??Infinity)||a.text.localeCompare(b.text)||a.id.localeCompare(b.id));
  const rows=sorted.slice((page-1)*30,page*30);
  const refs=await tx.dictionaryEntryReference.findMany({where:{normalized:{in:rows.map(w=>w.normalized)}},orderBy:[{snapshot:{importedAt:'desc'}},{snapshotId:'asc'}],distinct:['normalized'],select:refSelect});
  const byKey=new Map(refs.map(r=>[r.normalized,r]));
  return {page,total:sorted.length,items:rows.map(w=>{const ref=byKey.get(w.normalized),candidate=ref?dictionaryFill(w,ref):null;return {...w,reference:candidate&&ref?{...candidate,sourceUrl:ref.snapshot.sourceUrl,attribution:ref.snapshot.attribution}:null}})};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
type FillItem={wordId:string;expectedText:string;mode:'dictionary'|'manual';snapshotId?:string;token?:string;meaning?:string;part?:string;phonetic?:string};
export async function applyBreadthFill(db:PrismaClient,items:FillItem[]){
 if(!items.length||items.length>50||new Set(items.map(i=>i.wordId)).size!==items.length)throw new BadRequestException('每批需要1–50个不同词条');
 return db.$transaction(async tx=>{
  let words=0;const counts={meaning:0,part:0,phonetic:0};
  for(const item of [...items].sort((a,b)=>a.wordId.localeCompare(b.wordId))){
   await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${item.wordId} FOR UPDATE`;
   const word=await tx.word.findUnique({where:{id:item.wordId},select:wordSelect});
   if(!word||word.text!==item.expectedText||word.mastery!=='NEW'||word.meaning!=='')throw new ConflictException('词条已变化或已有释义，请刷新后重新核对：'+item.expectedText);
   let values:FillValues;
   if(item.mode==='dictionary'){
    if(!item.snapshotId||!item.token)throw new BadRequestException('词典来源不完整');
    const ref=await tx.dictionaryEntryReference.findUnique({where:{snapshotId_normalized:{snapshotId:item.snapshotId,normalized:word.normalized}}});
    const candidate=ref?dictionaryFill(word,ref):null;
    if(!ref||!candidate||candidate.token!==item.token)throw new ConflictException('词典候选或空字段已变化：'+item.expectedText);
    values=candidate.values;
    const fields=fillFields.filter(f=>values[f]!==undefined);
    await tx.dictionaryEntryReference.update({where:{snapshotId_normalized:{snapshotId:ref.snapshotId,normalized:ref.normalized}},data:{filledFields:[...new Set([...ref.filledFields,...fields])]}});
   }else if(item.mode==='manual'){
    values=blankFill(word,{meaning:item.meaning,part:item.part,phonetic:item.phonetic});
    if(fillFields.some(f=>item[f]?.trim()&&values[f]===undefined))throw new ConflictException('部分字段已有资料或超出长度：'+item.expectedText);
   }else throw new BadRequestException('无效补全方式');
   if(!values.meaning)throw new BadRequestException('请提供中文释义：'+item.expectedText);
   await tx.word.update({where:{id:word.id},data:values});words++;
   for(const f of fillFields)if(values[f]!==undefined)counts[f]++;
  }
  return {words,...counts};
 },{timeout:60000});
}

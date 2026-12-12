import { BadRequestException,NotFoundException } from '@nestjs/common';
import { Prisma,PrismaClient } from '@prisma/client';
import { collocationSource } from '../collocations/oanc-collocation-import';
import { glossCoverage,summarizeGlossCoverage,missingAssociations,summarizeBandQuality } from './breadth-gap-rules';
export async function readBreadthGaps(db:PrismaClient,input:{snapshotId:unknown;band?:unknown;page?:unknown;filter?:unknown;minimum?:unknown;sort?:unknown},now=new Date()){
 const {snapshotId}=input,band=Number(input.band??1),page=Number(input.page??1),filter=input.filter??'all',minimum=Number(input.minimum??10),sort=input.sort??'rank';
 if(typeof snapshotId!=='string'||!snapshotId||snapshotId.length>128||!Number.isInteger(band)||band<1||band>10||!Number.isInteger(page)||page<1||page>100||!['all','sense','collocation','unbuilt'].includes(String(filter))||![3,10,20].includes(minimum)||!['rank','reading'].includes(String(sort)))throw new BadRequestException('无效词汇缺口筛选');
 return db.$transaction(async tx=>{
  const source=await tx.vocabularyFrequencySnapshot.findUnique({where:{id:snapshotId},select:{id:true,unit:true,sourceKey:true}});
  if(!source||source.unit!=='lemma')throw new NotFoundException('请选择有效书面词头快照');
  const ranked=await tx.lexemeFrequency.findMany({where:{snapshotId,rank:{gte:(band-1)*1000+1,lte:band*1000}},orderBy:{rank:'asc'},select:{lexemeKey:true,rank:true}});
  const words=await tx.word.findMany({where:{normalized:{in:ranked.map(r=>r.lexemeKey)}},select:{id:true,text:true,normalized:true,meaning:true,mastery:true,personalSenses:{select:{id:true,part:true,meaning:true,mastery:true,archivedAt:true,fingerprint:true,example:true,collocations:{select:{phrase:true,archivedAt:true,senseFingerprint:true,corpusEvidence:true}}}}}});
  const keys=ranked.map(r=>r.lexemeKey);
  const [dictionary,corpus,lookups]=await Promise.all([
   tx.dictionaryEntryReference.findMany({where:{normalized:{in:keys}},orderBy:[{snapshot:{importedAt:'desc'}},{snapshotId:'asc'}],distinct:['normalized'],select:{normalized:true,translation:true,snapshotId:true}}),
   tx.corpusCollocationSnapshot.findFirst({where:{sourceKey:collocationSource.sourceKey},orderBy:[{importedAt:'desc'},{id:'asc'}],select:{id:true,sourceUrl:true,attribution:true}}),
   tx.vocabularyEncounter.groupBy({by:['wordId'],where:{wordId:{in:words.map(w=>w.id)},kind:{in:['reading_lookup','story_lookup']},createdAt:{gte:new Date(now.getTime()-30*86400000),lte:now}},_count:{_all:true}})
  ]);
  const lookupCounts=new Map(lookups.map(x=>[x.wordId,x._count._all]));
  const groups=corpus?await tx.lexemeCorpusCollocation.findMany({where:{snapshotId:corpus.id,lexemeKey:{in:keys}},select:{snapshotId:true,lexemeKey:true,headword:true,pos:true,partners:true}}):[];
  const wordMap=new Map(words.map(w=>[w.normalized,w])),dictMap=new Map(dictionary.map(d=>[d.normalized,d])),groupMap=new Map<string,typeof groups>();
  for(const g of groups){const list=groupMap.get(g.lexemeKey)??[];list.push(g);groupMap.set(g.lexemeKey,list)}
  const rows=ranked.flatMap(r=>{
   const w=wordMap.get(r.lexemeKey);if(!w||!['PASSIVE','LEARNING','ACTIVE'].includes(w.mastery))return [];
   const d=dictMap.get(w.normalized),gs=groupMap.get(w.normalized)??[],active=w.personalSenses.filter(s=>!s.archivedAt);
   const coverage=d?glossCoverage(d.translation,d.snapshotId,w.personalSenses):{candidates:0,active:0,archived:0,missing:[]},glosses=coverage.missing,associations=missingAssociations(gs,w.personalSenses,minimum);
   return [{id:w.id,text:w.text,meaning:w.meaning,mastery:w.mastery,rank:r.rank,readingLookups:lookupCounts.get(w.id)??0,hasDictionary:!!d,hasCorpus:gs.length>0,activeSenses:active.map(s=>({id:s.id,part:s.part,meaning:s.meaning,mastery:s.mastery,fingerprint:s.fingerprint})),unlearnedSenses:active.filter(s=>s.mastery==='NEW').length,referenceCoverage:{candidates:coverage.candidates,active:coverage.active,archived:coverage.archived,missing:glosses.length},missingGlosses:glosses.length,missingAssociations:associations.length,glosses:glosses.slice(0,20),associations:associations.slice(0,3)}];
  });
  const quality=summarizeBandQuality(ranked.map(r=>({word:wordMap.get(r.lexemeKey),hasDictionary:dictMap.has(r.lexemeKey),hasCorpus:groupMap.has(r.lexemeKey)})));
  const matches=rows.filter(w=>filter==='unbuilt'?!w.activeSenses.length:filter==='sense'?w.missingGlosses>0:filter==='collocation'?w.missingAssociations>0:w.missingGlosses>0||w.missingAssociations>0||!w.activeSenses.length||w.unlearnedSenses>0);
  if(sort==='reading')matches.sort((a,b)=>b.readingLookups-a.readingLookups||a.rank-b.rank);
  return {band,page,source,corpus,quality,total:matches.length,summary:{ranked:ranked.length,known:rows.length,unbuilt:rows.filter(w=>!w.activeSenses.length).length,withGlossGaps:rows.filter(w=>w.missingGlosses>0).length,withAssociationGaps:rows.filter(w=>w.missingAssociations>0).length,withoutDictionary:rows.filter(w=>!w.hasDictionary).length,withoutCorpus:rows.filter(w=>!w.hasCorpus).length,referenceCoverage:summarizeGlossCoverage(rows),unlearnedSenses:rows.reduce((n,w)=>n+w.unlearnedSenses,0)},items:matches.slice((page-1)*20,page*20)};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}

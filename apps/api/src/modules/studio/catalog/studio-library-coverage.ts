import {readFamilyCoverageGroups} from '../studio-family-coverage';
import {summarizeFamilyCoverage} from '../studio-family-coverage-rules';
import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {levels,type Level} from '../studio-i-plus-one';
import {readVerifiedTargetPool} from '../production/studio-target-pool';
import {reviewStudioCandidate} from '../reading/studio-reading-candidate';
import {decodeReadingLabPublication} from '../../reading/materials/reading-lab-publications';
import {isIndependentReadingLabId} from '../../reading/materials/reading-lab-publication-contract';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import type {CreationLevel} from './studio-library-snapshot';
import {measureLibraryCoverage,coverageSummary,prioritizeCoverageGaps,type CoverageWord,type CoverageDocument} from './studio-library-coverage-rules';
const bankCap=20000,publicationCap=240,taskCap=240;
export async function readLibraryCoverageEvidence(db:PrismaClient,words:readonly CoverageWord[]){
 const [pubs,tasks]=await Promise.all([
  db.studioReadingPublication.findMany({orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:publicationCap+1,select:{assetId:true,documentId:true,digest:true,level:true,candidate:true}}),
  db.studioBatchTask.findMany({where:{status:'succeeded',plan:{mode:'reading'}},orderBy:[{completedAt:'desc'},{id:'desc'}],take:taskCap+1,select:{targets:true,coverage:true}})
 ]);
 const documents:CoverageDocument[]=pubs.slice(0,publicationCap).flatMap(p=>{
  if(p.assetId.startsWith('lab:')){
   const passage=decodeReadingLabPublication(p);
   if(!passage||(!isIndependentReadingLabId(passage.id)&&!readingPassages.some(original=>original.id===passage.id)))return [];
   // Lab snapshots have no explicit vocabulary list. Count exact body evidence only.
   return [{assetId:p.assetId,documentId:p.documentId,paragraphs:passage.paragraphs,vocabulary:[]}];
  }
  const c=reviewStudioCandidate(JSON.stringify(p.candidate),'reading',p.level as CreationLevel).candidate;
  return c?[{assetId:p.assetId,documentId:p.documentId,paragraphs:c.paragraphs??[],vocabulary:c.vocabulary??[]}]:[];
 });
 return {metrics:measureLibraryCoverage(words,documents,tasks.slice(0,taskCap)),publicationCount:documents.length,assetCount:new Set(documents.map(p=>p.assetId)).size,taskCount:Math.min(tasks.length,taskCap),publicationLimited:pubs.length>publicationCap,taskLimited:tasks.length>taskCap,invalidPublications:Math.min(pubs.length,publicationCap)-documents.length};
}
export async function readStudioLibraryCoverage(db:PrismaClient,bankId:unknown,level:unknown){
 if(typeof bankId!=='string'||!bankId.trim()||bankId.length>100||!levels.includes(level as Level))throw new BadRequestException('请选择有效词库和等级');
 const bank=await db.bank.findUnique({where:{id:bankId},select:{id:true,name:true,_count:{select:{words:true}}}});
 if(!bank)throw new NotFoundException('词库不存在');
 const [words,pool]=await Promise.all([
  db.word.findMany({where:{banks:{some:{bankId}}},orderBy:{id:'asc'},take:bankCap,select:{id:true,text:true,meaning:true,mastery:true,lexeme:{select:{normalized:true,text:true,forms:true}}}}),
  readVerifiedTargetPool(db,bankId,level as Level)
 ]);
 const families=await readFamilyCoverageGroups(db,words);
 const union=[...new Map([...words,...pool,...families.prepared.probes].map(w=>[w.id,w])).values()];
 const {metrics,...evidence}=await readLibraryCoverageEvidence(db,union);
 const gaps=prioritizeCoverageGaps(pool,metrics).filter(w=>metrics.get(w.id)?.matchable&&!metrics.get(w.id)?.bodyAssets).slice(0,40).map(w=>({id:w.id,text:w.text,meaning:w.meaning,part:w.part,level:w.level,mastery:w.mastery,due:w.due,frequencyRank:w.frequencyRank,generated:metrics.get(w.id)!.generated}));
 return {bank:{id:bank.id,name:bank.name,total:bank._count.words},level,bankLimited:bank._count.words>bankCap,poolLimited:bank._count.words>bankCap,...evidence,relatedCoverage:{...summarizeFamilyCoverage(families.prepared,metrics),limited:families.limited||bank._count.words>bankCap||evidence.publicationLimited||evidence.invalidPublications>0},bankCoverage:coverageSummary(words,metrics),poolCoverage:coverageSummary(pool,metrics),gaps,notice:'在所扫描的正式自制阅读版本中，按词头/短语精确表面形式统计，正文与词表需在同一版本命中；分级阅读出版快照只提供正文证据，无显式词表；同一资产修订去重，跨所有目标等级。生成覆盖只统计成功批量任务中正文出现且列入词表的指定词，独立于正式出版。词形匹配不证明义项一致、已读或已掌握；认识状态来自个人词库。未命中表示扫描范围内缺少证据。i+1 池为当前等级有依据的待掌握词，可能含符合到期规则的较低等级词。'};
}

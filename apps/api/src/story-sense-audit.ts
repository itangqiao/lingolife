import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { decodeRevision, revisionInclude } from './story-store';
import { isPublishedLevel } from './story-seasons';
import { storyText } from './story-content';
import { matchVocabulary } from './recurrence';

type Db=PrismaClient|Prisma.TransactionClient;
export async function reviewQueue(db:Db){
 const chapters=await db.storyChapter.findMany({orderBy:[{level:'asc'},{chapterIndex:'asc'}],include:{revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,include:revisionInclude}}});
 const bySense=new Map<string,{senseId:string;text:string;meaning:string;lexemeKey:string;cefr:string|null;evidence:string|null;source:string|null;reviewedAt:Date|null;contexts:{chapterId:string;revisionId:string;level:string;excerpt:string}[]}>();
 for(const c of chapters){const r=c.revisions[0];if(!r)continue;const chapter=decodeRevision(r);
  for(const t of r.targets){
   if(t.sense.reviewedAt&&t.sense.cefr&&t.sense.evidence&&t.sense.source)continue;
   let item=bySense.get(t.senseId);if(!item){item={senseId:t.senseId,text:t.surface,meaning:t.sense.meaning,lexemeKey:t.sense.lexemeKey,cefr:t.sense.cefr,evidence:t.sense.evidence,source:t.sense.source,reviewedAt:t.sense.reviewedAt,contexts:[]};bySense.set(t.senseId,item)}
   const paragraph=chapter.scenes.flatMap(s=>s.paragraphs).find(p=>matchVocabulary(p,t.surface))??storyText(chapter);
   item.contexts.push({chapterId:c.id,revisionId:r.id,level:c.level,excerpt:paragraph.slice(0,900)});
  }
 }
 const profiles=await db.lexemeProfile.findMany({where:{lexemeKey:{in:[...new Set([...bySense.values()].map(s=>s.lexemeKey))]}},select:{lexemeKey:true,headword:true,pos:true,cefr:true,rowNumber:true,source:{select:{id:true,title:true,version:true,sourceUrl:true}}},orderBy:[{sourceId:'asc'},{rowNumber:'asc'}]});
 const replacements=await db.lexemeSense.findMany({where:{lexemeKey:{in:[...new Set([...bySense.values()].map(s=>s.lexemeKey))]},reviewedAt:{not:null},cefr:{not:null},evidence:{not:null},source:{not:null}},select:{id:true,lexemeKey:true,meaning:true,cefr:true,evidence:true,source:true}});
 const items=[...bySense.values()].map(s=>({...s,status:s.cefr&&s.evidence&&s.source?'source-provided' as const:'ungraded' as const,occurrences:s.contexts.length,levels:[...new Set(s.contexts.map(c=>c.level))],contexts:s.contexts.slice(0,4),profiles:profiles.filter(p=>p.lexemeKey===s.lexemeKey).slice(0,12),reviewedAlternatives:replacements.filter(p=>p.lexemeKey===s.lexemeKey&&p.meaning===s.meaning&&p.id!==s.senseId)})).sort((a,b)=>Number(a.status!=='ungraded')-Number(b.status!=='ungraded')||b.occurrences-a.occurrences||a.text.localeCompare(b.text)||a.senseId.localeCompare(b.senseId));
 return {items,total:items.length,ungraded:items.filter(i=>i.status==='ungraded').length,notice:'按实际发布章节的独立义项去重，优先出现次数多的待分级义项。词表匹配为词头及词性线索，不能直接确认语境等级。人工审核会创建新义项，既有章节和学习证据保持原 ID；同义审核候选供编辑者核对，需显式采用新版本。'};
}
export async function repairReviewLabels(db:PrismaClient,raw:unknown){
 if(!raw||typeof raw!=='object')throw new BadRequestException('需要章节及当前发布版本');
 const x=raw as {chapterId?:unknown;revisionId?:unknown;confirmed?:unknown};
 if(typeof x.chapterId!=='string'||typeof x.revisionId!=='string'||x.confirmed!==true)throw new BadRequestException('请明确确认修正当前发布版本');
 const chapterId=x.chapterId,revisionId=x.revisionId;
 try{return await db.$transaction(async tx=>{
  const identity=await tx.storyChapter.findUnique({where:{id:chapterId},include:{revisions:{orderBy:{version:'desc'},take:1,include:revisionInclude}}});
  const r=identity?.revisions[0];if(!identity||!isPublishedLevel(identity.level)||!r)throw new BadRequestException('章节不存在');
  if(r.id!==revisionId||!r.publishedAt)throw new ConflictException('当前存在更新版本或未发布草稿，请先处理');
  const earlier=await tx.storyRevisionTarget.findMany({where:{revision:{publishedAt:{not:null},chapter:{level:identity.level,chapterIndex:{lt:identity.chapterIndex}}}},select:{senseId:true}});
  const seen=new Set(earlier.map(t=>t.senseId));
  const changed=r.targets.filter(t=>t.kind==='review'&&!seen.has(t.senseId));
  if(!changed.length)return {chapterId,revisionId,changed:[],action:'unchanged'};
  const version=r.version+1,id=chapterId+':v'+version;
  await tx.storyRevision.create({data:{id,chapterId,version,title:r.title,zh:r.zh,topic:r.topic,words:r.words,payload:r.payload as Prisma.InputJsonValue,publishedAt:new Date()}});
  await tx.storyRevisionTarget.createMany({data:r.targets.map(t=>({revisionId:id,position:t.position,senseId:t.senseId,surface:t.surface,kind:t.kind==='review'&&!seen.has(t.senseId)?'new':t.kind}))});
  return {chapterId,revisionId:id,changed:changed.map(t=>({text:t.surface,meaning:t.sense.meaning,senseId:t.senseId})),action:'published'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('章节已更新，请刷新');throw e}
}

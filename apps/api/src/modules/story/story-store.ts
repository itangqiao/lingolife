import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import type { Chapter, ChapterPayload, PublishedLevel, SenseEvidence } from './story-content';
import { isPublishedLevel } from './story-seasons';
import { normalizeStoryTerm } from './story-forms';

export const revisionInclude={targets:{orderBy:{position:'asc' as const},include:{sense:{include:{lexeme:true}}}}} satisfies Prisma.StoryRevisionInclude;
export type StoredRevision=Prisma.StoryRevisionGetPayload<{include:typeof revisionInclude}>;
export type StoryDb=PrismaClient|Prisma.TransactionClient;
export function decodeRevision(row:StoredRevision):Chapter {
 const payload=row.payload as unknown as ChapterPayload;
 return {...payload,id:row.chapterId,title:row.title,zh:row.zh,topic:row.topic,
  targets:row.targets.map(t=>({text:t.surface,kind:t.kind as 'new'|'review',meaning:t.sense.meaning,forms:[...new Set([normalizeStoryTerm(t.surface),...t.sense.lexeme.forms])],evidence:t.sense.cefr&&t.sense.evidence&&t.sense.source?{level:t.sense.cefr as SenseEvidence['level'],sense:t.sense.evidence,source:t.sense.source}:null}))};
}
export async function chapterIdentity(db:StoryDb,id:string){
 const chapter=await db.storyChapter.findUnique({where:{id}});
 if(!chapter||!isPublishedLevel(chapter.level))throw new BadRequestException('该章节尚未发布');
 return {...chapter,level:chapter.level as PublishedLevel,index:chapter.chapterIndex};
}
export async function publishedRevision(db:StoryDb,chapterId:string,revisionId?:string|null){
 const row=await db.storyRevision.findFirst({where:{chapterId,publishedAt:{not:null},...(revisionId?{id:revisionId}:{})},orderBy:{version:'desc'},include:revisionInclude});
 if(!row)throw new BadRequestException('章节版本不存在或尚未发布');
 return {revisionId:row.id,version:row.version,chapter:decodeRevision(row),senseIds:new Map(row.targets.map(t=>[t.surface,t.senseId]))};
}
export async function previousOpening(db:StoryDb,level:PublishedLevel,index:number,previous:{choice:number;revisionId:string|null}|undefined){
 if(!previous||index<1)return '';
 const identity=await db.storyChapter.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}});
 if(!identity)throw new ServiceUnavailableException('前章内容缺失，请检查迁移');
 const prior=await publishedRevision(db,identity.id,previous.revisionId||identity.id+':v1');
 return prior.chapter.choices[previous.choice]?.nextOpening||'';
}
export async function resolveSceneAssets(db:StoryDb,chapter:Chapter){
 const keys=[...new Set(chapter.scenes.map(s=>s.art))];
 const assets=await db.storyAsset.findMany({where:{key:{in:keys}}});
 const byKey=new Map(assets.map(a=>[a.key,a]));
 return chapter.scenes.map(s=>{
  const asset=byKey.get(s.art);
  if(!asset||asset.kind!=='builtin-svg')throw new ServiceUnavailableException('场景素材尚不可用：'+s.art);
  return {...s,art:asset.locator};
 });
}
export async function storyBoard(db:StoryDb,level:PublishedLevel){
 const seasons=await db.storySeason.findMany({include:{coverAsset:true,volumes:{orderBy:{number:'asc'},include:{chapters:{orderBy:{chapterIndex:'asc'},include:{revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{title:true,zh:true,topic:true,words:true}}}}}}}});
 if(!seasons.length)throw new ServiceUnavailableException('故事内容尚未迁移，请执行数据库迁移');
 const progress=await db.storyChapterCompletion.findMany({select:{level:true,chapterIndex:true}});
 const complete=(l:string,i:number)=>progress.some(p=>p.level===l&&p.chapterIndex===i);
 const prepared=seasons.map(s=>{
  const chapters=s.volumes.flatMap(v=>v.chapters.flatMap(c=>{const revision=c.revisions[0];return revision?[{id:c.id,index:c.chapterIndex,volume:v.number,...revision,status:complete(s.level,c.chapterIndex)?'completed':c.chapterIndex===0||complete(s.level,c.chapterIndex-1)?'ready':'locked'}]:[];})).sort((a,b)=>a.index-b.index);
  return {level:s.level,title:s.title,summary:s.summary,art:s.coverAsset.locator,volumes:s.volumes.map(v=>({id:v.number,title:v.title})),chapters,completed:chapters.filter(c=>c.status==='completed').length};
 });
 const season=prepared.find(s=>s.level===level);
 if(!season)throw new BadRequestException('该等级尚未发布');
 return {...season,seasons:prepared.map(s=>({level:s.level,title:s.title,published:s.chapters.length>0,completed:s.completed,total:s.chapters.length}))};
}

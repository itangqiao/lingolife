import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {studioLevels} from '../studio-assistant';
import {reviewStudioCandidate} from '../reading/studio-reading-candidate';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import {summarizeReadingContribution,type ArticleEvidence,type EncounterEvidence} from '../reading/studio-reading-contribution-rules';
import {groupTopics,summarizeTopic,comparePublishedBodies,type TopicAttempt,type TopicStatus} from './studio-topic-insight-rules';
const taskCap=120,publicationCap=240,eventCap=5000,bodyCap=60;
export async function readStudioTopicInsights(db:PrismaClient,level:unknown){
 if(typeof level!=='string'||!studioLevels.some(l=>l===level))throw new BadRequestException('请选择有效等级');
 const all=await db.studioBatchTask.findMany({where:{level,plan:{mode:'reading'}},orderBy:[{plan:{createdAt:'desc'}},{ordinal:'desc'},{id:'desc'}],take:taskCap+1,select:{id:true,title:true,level:true,status:true}});
 const tasks=all.slice(0,taskCap),groups=groupTopics(tasks);
 const assets=tasks.filter(t=>t.status==='succeeded').map(t=>'batch-asset:'+t.id);
 const pubs=assets.length?await db.studioReadingPublication.findMany({where:{level,assetId:{in:assets}},orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:publicationCap+1,select:{documentId:true,assetId:true,level:true,candidate:true,document:{select:{name:true,text:true}},_count:{select:{attempts:true}},attempts:{orderBy:[{createdAt:'asc'},{id:'asc'}],take:1,select:{createdAt:true,correct:true,total:true}}}}):[];
 const publications=pubs.slice(0,publicationCap),ids=publications.map(p=>p.documentId);
 const found=ids.length?await db.vocabularyEncounter.findMany({where:{readingDocumentId:{in:ids},kind:{in:['reading_lookup','reading_understood']}},orderBy:[{createdAt:'asc'},{id:'asc'}],take:eventCap+1,select:{id:true,wordId:true,readingDocumentId:true,kind:true,createdAt:true,readingBaselineMastery:true,readingBaselineHasMeaning:true,word:{select:{text:true,mastery:true,meaning:true}}}}):[];
 const limited=all.length>taskCap||pubs.length>publicationCap||found.length>eventCap;
 const events:EncounterEvidence[]=found.slice(0,eventCap).flatMap(e=>e.readingDocumentId&&(e.kind==='reading_lookup'||e.kind==='reading_understood')?[{id:e.id,documentId:e.readingDocumentId,wordId:e.wordId,text:e.word.text,kind:e.kind,createdAt:e.createdAt.toISOString(),baselineMastery:e.readingBaselineMastery,baselineHasMeaning:e.readingBaselineHasMeaning,currentMastery:e.word.mastery,currentHasMeaning:!!e.word.meaning.trim()}]:[]);
 const articles:ArticleEvidence[]=publications.map(p=>({documentId:p.documentId,assetId:p.assetId,title:p.document.name,level:p.level,attempts:p._count.attempts,targetCount:reviewStudioCandidate(JSON.stringify(p.candidate),'reading',p.level as CreationLevel).candidate?.vocabulary?.length??0}));
 const attempts:TopicAttempt[]=publications.flatMap(p=>p.attempts.map(a=>({assetId:p.assetId,documentId:p.documentId,createdAt:a.createdAt.toISOString(),correct:a.correct,total:a.total})));
 const rows=groups.map(g=>{
  const keys=new Set(g.tasks.map(t=>'batch-asset:'+t.id)),related=articles.filter(a=>keys.has(a.assetId));
  const docIds=new Set(related.map(a=>a.documentId)),contribution=summarizeReadingContribution(related,events.filter(e=>docIds.has(e.documentId))).summary;
  return {key:g.key,topic:g.topic,planned:g.tasks.length,generated:g.tasks.filter(t=>t.status==='succeeded').length,publishedAssets:new Set(related.map(a=>a.assetId)).size,publicationCount:related.length,...summarizeTopic(attempts.filter(a=>keys.has(a.assetId)),{lookedUp:contribution.lookedUp,baselineNew:contribution.baselineNew,recognizedNow:contribution.recognizedNow,meaningFilledNow:contribution.meaningFilledNow},limited)};
 });
 const order:Record<TopicStatus,number>={promising:0,observed:1,review:2,insufficient:3,partial:4};
 rows.sort((a,b)=>order[a.status]-order[b.status]||(b.recognitionRate??-1)-(a.recognitionRate??-1)||b.baselineNew-a.baselineNew||b.planned-a.planned||a.topic.localeCompare(b.topic));
 const latest=new Map<string,typeof publications[number]>();for(const p of publications)if(!latest.has(p.assetId))latest.set(p.assetId,p);
 const body=comparePublishedBodies([...latest.values()].slice(0,bodyCap).map(p=>({assetId:p.assetId,documentId:p.documentId,title:p.document.name,text:p.document.text})));
 return {level,topics:rows,taskCount:tasks.length,publicationCount:publications.length,eventCount:events.length,limited,body:{...body,limited:latest.size>bodyCap||pubs.length>publicationCap||all.length>taskCap},notice:'按批量任务保存标题归组，并通过 batch-asset ID 关联出版版本；手工独立创作、历史无来源查词不纳入。每主题按词条最早查词去重，按资产最早答题去重；认识变化为后续状态关联。至少2篇首答、6题和5个原生词才评估观察价值；首答正确率低于60%提示核查，正确率至少60%且原生词当前认识比例至少60%标记较高观察价值。任一统计上限命中时暂缓判断。主题字面相似和正文5词组重合仅供编辑核查，不推断语义重复。'};
}

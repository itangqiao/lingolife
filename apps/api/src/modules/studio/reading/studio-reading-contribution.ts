import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {studioLevels} from '../studio-assistant';
import {reviewStudioCandidate} from './studio-reading-candidate';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import {summarizeReadingContribution,type EncounterEvidence} from './studio-reading-contribution-rules';
export async function readReadingContribution(db:PrismaClient,level:unknown){
 if(typeof level!=='string'||!studioLevels.some(l=>l===level))throw new BadRequestException('请选择有效等级');
 const publications=await db.studioReadingPublication.findMany({where:{level},orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:51,select:{documentId:true,assetId:true,level:true,candidate:true,document:{select:{name:true}},_count:{select:{attempts:true}}}});
 const articles=publications.slice(0,50).map(p=>({documentId:p.documentId,assetId:p.assetId,title:p.document.name,level:p.level,attempts:p._count.attempts,targetCount:reviewStudioCandidate(JSON.stringify(p.candidate),'reading',p.level as CreationLevel).candidate?.vocabulary?.length??0}));
 const ids=articles.map(a=>a.documentId);
 const found=ids.length?await db.vocabularyEncounter.findMany({where:{readingDocumentId:{in:ids},kind:{in:['reading_lookup','reading_understood']}},orderBy:[{createdAt:'asc'},{id:'asc'}],take:5001,select:{id:true,readingDocumentId:true,wordId:true,kind:true,createdAt:true,readingBaselineMastery:true,readingBaselineHasMeaning:true,word:{select:{text:true,mastery:true,meaning:true}}}}):[];
 const events:EncounterEvidence[]=found.slice(0,5000).flatMap(e=>e.readingDocumentId&&(e.kind==='reading_lookup'||e.kind==='reading_understood')?[{id:e.id,documentId:e.readingDocumentId,wordId:e.wordId,text:e.word.text,kind:e.kind,createdAt:e.createdAt.toISOString(),baselineMastery:e.readingBaselineMastery,baselineHasMeaning:e.readingBaselineHasMeaning,currentMastery:e.word.mastery,currentHasMeaning:!!e.word.meaning.trim()}]:[]);
 return {level,publicationLimited:publications.length>50,eventLimited:found.length>5000,scannedEvents:events.length,...summarizeReadingContribution(articles,events),notice:'仅统计已记录文章来源的新查词及理解自评事件；历史无来源事件保留但无法归因。全局按词条去重，以扫描范围内最早查词时状态为基线；各篇单独去重，合计可能重叠。当前认识与释义补全是后续状态关联，可能由其他学习活动产生。计划词汇及理解题成绩单列，不证明已掌握目标词。'};
}

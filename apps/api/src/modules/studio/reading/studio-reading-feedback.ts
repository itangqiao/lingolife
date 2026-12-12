import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {studioLevels} from '../studio-assistant';
import {summarizeReadingFeedback,feedbackInstruction,type FeedbackSample} from './studio-reading-feedback-rules';
export async function readReadingFeedback(db:PrismaClient,level:unknown){
 if(typeof level!=='string'||!studioLevels.some(l=>l===level))throw new BadRequestException('请选择有效等级');
 const since=new Date(Date.now()-90*86400000).toISOString();
 // Read earliest saved attempt per publication, including older attempts to avoid treating retakes as first attempts.
 const publications=await db.studioReadingPublication.findMany({where:{level,attempts:{some:{}}},orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:101,select:{assetId:true,documentId:true,attempts:{orderBy:[{createdAt:'asc'},{id:'asc'}],take:1,select:{createdAt:true,correct:true,total:true,wordCount:true,activeSeconds:true,lookupClicks:true}}}});
 const rows:FeedbackSample[]=publications.slice(0,100).flatMap(p=>p.attempts.map(a=>({...a,createdAt:a.createdAt.toISOString(),assetId:p.assetId,documentId:p.documentId})));
 const summary=summarizeReadingFeedback(rows,since);
 return {level,since,limited:publications.length>100,publicationCount:Math.min(publications.length,100),summary,instruction:feedbackInstruction(level,summary.mode),notice:'最近100个有成绩的出版版本中，按资产保留最早记录，再取90天内最近20个不同资产；至少3篇及10题才给出调整建议。超出扫描范围的历史可能影响首答选择。速度和查词密度为已计时样本的全文估算，不用于自动升降级。'};
}

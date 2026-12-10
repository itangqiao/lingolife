import {verifyStoryMediaFile} from './studio-media';
import {BadRequestException,NotFoundException,ConflictException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {reviewStudioCandidate,readingCandidateIssues} from './studio-reading-candidate';
import type {CreationLevel} from './studio-library-snapshot';
import {auditSeriesCanon,summarizeSeriesImages,normalizeSeriesCanon,type CanonChapter,type SeriesCanon} from './studio-series-canon-rules';
function candidate(raw:string|null,level:string){if(!raw)return null;const c=reviewStudioCandidate(raw,'reading',level as CreationLevel).candidate;return c&&!readingCandidateIssues(c).length?c:null}
export async function readSeriesCanonAudit(db:PrismaClient,id:string){
 if(!id||id.length>100)throw new BadRequestException('计划标识无效');
 const plan=await db.studioBatchPlan.findUnique({where:{id},select:{id:true,mode:true,seriesPremise:true,seriesCanon:true,tasks:{orderBy:{ordinal:'asc'},take:9,select:{id:true,ordinal:true,title:true,level:true,status:true,result:true}}}});
 if(!plan||plan.mode!=='reading'||!plan.seriesPremise)throw new NotFoundException('连续课程不存在');
 if(plan.tasks.length<2||plan.tasks.length>8)throw new ConflictException('章节数量异常');
 let canon:SeriesCanon|null=null;
 try{if(plan.seriesCanon!==null)canon=normalizeSeriesCanon(plan.seriesCanon)}catch{throw new ConflictException('保存的人物档案格式异常，请先核查')}
 const chapters:CanonChapter[]=await Promise.all(plan.tasks.map(async t=>{
  const latest=await db.studioReadingPublication.findFirst({where:{assetId:'batch-asset:'+t.id,level:t.level},orderBy:[{createdAt:'desc'},{documentId:'desc'}],select:{documentId:true,candidate:true,level:true}});
  const original=t.status==='succeeded'?candidate(t.result,t.level):null;
  const published=latest?candidate(JSON.stringify(latest.candidate),latest.level):null;
  return {id:t.id,ordinal:t.ordinal,title:t.title,status:t.status,original:original?.paragraphs??null,originalImages:original?.illustrations??[],published:latest?{documentId:latest.documentId,paragraphs:published?.paragraphs??null,images:published?.illustrations??[]}:null};
 }));
 const rows=auditSeriesCanon(canon,chapters);
 const paths=[...new Set([...rows.flatMap(r=>r.images.map(i=>i.src)),...(canon?.characters??[]).flatMap(c=>c.referenceImage?[c.referenceImage]:[]),...(canon?.visual?.referenceImage?[canon.visual.referenceImage]:[])])];
 const mediaChecks=await Promise.all(paths.map(async path=>({path,available:await verifyStoryMediaFile(path,'image').catch(()=>false)})));
 return {planId:plan.id,checkedAt:new Date().toISOString(),canon,rows,imageSummary:summarizeSeriesImages(rows),mediaChecks,notice:'正文对比忽略 Unicode 兼容字符及段内空白差异；名称计数按登记名称匹配，中文名按字面命中。称谓、代词及别名可能未命中，某人物未出现也可能合理。后续章节生成仍依据上一章原始候选；若较早章节正式正文与原始候选不同，提示人工核查后续情节，不自动推断矛盾、修改内容或更新学习状态。'};
}

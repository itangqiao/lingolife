import {createHash} from 'node:crypto';
import {BadRequestException,ConflictException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {readSeriesCanonAudit} from '../reading/studio-series-canon';
import {buildSeriesImageBrief} from '../reading/studio-series-canon-rules';
import {parseReadingIllustrations} from '../reading/studio-reading-illustrations';
import {fingerprintStoryImage} from './studio-media';
import type {CanonAuditRow,SeriesCanon} from '../reading/studio-series-canon-rules';
const categories=['appearance','wardrobe','setting','style','context','other'];
export function visualEvidence(canon:SeriesCanon|null,row:CanonAuditRow,slot:number,fingerprints:ReadonlyMap<string,string|null>=new Map()){
 const image=row.images.find(i=>i.paragraph===slot);
 if(!image||row.source==='unavailable'||!row.bodySnapshot)return null;
 const paths=[...new Set([image.src,...(row.imageBriefs.find(b=>b.slot===slot)?.references??[]).map(r=>r.path)])].sort();
 return createHash('sha256').update(JSON.stringify(['v2',canon,row.source,row.documentId,row.bodySnapshot,image,paths.map(path=>[path,fingerprints.get(path)??null])])).digest('hex');
}
export function parseVisualReview(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('审核数据无效');
 const v=raw as Record<string,unknown>;
 if(!Array.isArray(v.items)||!v.items.length||v.items.length>32||!['passed','revision'].includes(String(v.status))||!Array.isArray(v.categories)||v.categories.some(c=>typeof c!=='string'||!categories.includes(c))||typeof v.note!=='string'||v.note.length>500)throw Error('审核字段无效');
 const tags=[...new Set(v.categories as string[])],note=v.note.trim();
 if(v.status==='revision'&&(!tags.length||!note))throw Error('待修订须选择问题并填写备注');
 if(v.status==='passed'&&tags.length)throw Error('通过记录不能包含问题分类');
 const items=v.items.map(i=>{if(!i||typeof i!=='object'||typeof i.taskId!=='string'||i.taskId.length>100||!Number.isInteger(i.slot)||i.slot<0||typeof i.evidence!=='string'||!/^[a-f0-9]{64}$/.test(i.evidence))throw Error('图片审核标识无效');return {taskId:i.taskId as string,slot:i.slot as number,evidence:i.evidence as string}});
 if(new Set(items.map(i=>JSON.stringify([i.taskId,i.slot]))).size!==items.length)throw Error('重复审核项');
 return {items,status:String(v.status),categories:tags,note};
}
// Local candidates remain local; validate their illustration snapshot against the immutable server body.
export function applyLocalReviewSnapshots(audit:Awaited<ReturnType<typeof readSeriesCanonAudit>>,raw:unknown){
 if(raw===undefined)return audit;
 if(!Array.isArray(raw)||raw.length>8)throw new BadRequestException('候选配图快照无效');
 const seen=new Set<string>(),rows=[...audit.rows];
 for(const item of raw){
  if(!item||typeof item!=='object'||typeof item.taskId!=='string'||seen.has(item.taskId))throw new BadRequestException('候选章节无效或重复');
  seen.add(item.taskId);const index=rows.findIndex(r=>r.id===item.taskId),row=rows[index];
  if(!row||row.source!=='original'||!row.bodySnapshot||item.bodySnapshot!==row.bodySnapshot)throw new ConflictException('候选正文或出版状态已变化，请刷新');
  let images:CanonAuditRow['images'];try{if(!Array.isArray(item.images))throw Error('配图无效');images=parseReadingIllustrations(item.images,JSON.parse(row.bodySnapshot).length)}catch{throw new BadRequestException('候选配图格式无效')}
  rows[index]={...row,images};
 }
 return {...audit,rows};
}
async function reviewFingerprints(audit:Awaited<ReturnType<typeof readSeriesCanonAudit>>){
 const paths=[...new Set(audit.rows.flatMap(row=>row.images.flatMap(image=>[image.src,...(row.imageBriefs.find(b=>b.slot===image.paragraph)?.references??[]).map(r=>r.path)])))];
 const result=new Map<string,string|null>();for(const path of paths)result.set(path,await fingerprintStoryImage(path));return result;
}
export async function readVisualReviews(db:PrismaClient,id:string,snapshots?:unknown){
 const audit=applyLocalReviewSnapshots(await readSeriesCanonAudit(db,id),snapshots);
 const fingerprints=await reviewFingerprints(audit);
 const history=await db.studioVisualReview.findMany({where:{planId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],distinct:['taskId','slot']});
 const items=audit.rows.flatMap(row=>row.images.map(image=>{const evidence=visualEvidence(audit.canon,row,image.paragraph,fingerprints);const latest=history.find(h=>h.taskId===row.id&&h.slot===image.paragraph);return {taskId:row.id,slot:image.paragraph,path:image.src,fileVerified:!!fingerprints.get(image.src),bodySnapshot:row.bodySnapshot,source:row.source,image,evidence,review:latest?.evidence===evidence?latest:null,stale:!!latest&&latest.evidence!==evidence}}));
 const recent=await db.studioVisualReview.findMany({where:{planId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:101});
 const historyRows=recent.slice(0,100).map(h=>{const current=items.find(i=>i.taskId===h.taskId&&i.slot===h.slot);return {...h,current:current?.review?.id===h.id,chapterTitle:audit.rows.find(r=>r.id===h.taskId)?.title??h.taskId}});
 return {items,history:historyRows,historyLimited:recent.length>100};
}
export async function saveVisualReviews(db:PrismaClient,id:string,raw:unknown){
 let input:ReturnType<typeof parseVisualReview>;try{input=parseVisualReview(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'审核无效')}
 const snapshots=(raw as Record<string,unknown>).snapshots;
 const audit=applyLocalReviewSnapshots(await readSeriesCanonAudit(db,id),snapshots);
 const fingerprints=await reviewFingerprints(audit);
 for(const item of input.items){const row=audit.rows.find(r=>r.id===item.taskId),image=row?.images.find(i=>i.paragraph===item.slot);if(!row||!image||visualEvidence(audit.canon,row,item.slot,fingerprints)!==item.evidence)throw new ConflictException('内容已更新，请刷新审核');if(input.status==='passed'&&(!fingerprints.get(image.src)||(row.imageBriefs.find(b=>b.slot===item.slot)?.references??[]).some(r=>!fingerprints.get(r.path))))throw new ConflictException('图片不可用，无法通过审核')}
 await db.$transaction(input.items.map(item=>db.studioVisualReview.create({data:{planId:id,...item,status:input.status,categories:input.categories,note:input.note}})));
 return readVisualReviews(db,id,snapshots);
}

// Advisory publication preflight: evaluate the exact proposed article, without mutating any publication or review.
export function preflightDecision(latest:{evidence:string;status:string;note:string;categories:string[]}|undefined,evidence:string|null,verified:boolean){
 if(!verified)return {status:'unavailable',note:'图片或关联参考图无法确认',categories:[] as string[]};
 if(!latest)return {status:'pending',note:'尚无人工审核记录',categories:[] as string[]};
 if(latest.evidence!==evidence)return {status:'stale',note:'审核证据已变化',categories:[] as string[]};
 return {status:latest.status==='passed'?'passed':'revision',note:latest.note,categories:latest.categories};
}
export async function readingVisualPreflight(db:PrismaClient,assetId:string,level:string,candidate:{title:string;paragraphs?:string[];illustrations?:CanonAuditRow['images']}){
 if(!assetId.startsWith('batch-asset:'))return {applicable:false,items:[],notice:'普通阅读材料沿用现有出版检查。'};
 const task=await db.studioBatchTask.findUnique({where:{id:assetId.slice('batch-asset:'.length)},select:{id:true,level:true,planId:true,plan:{select:{mode:true,seriesPremise:true}}}});
 if(!task||task.level!==level||task.plan.mode!=='reading'||!task.plan.seriesPremise)return {applicable:false,items:[],notice:'此候选未关联连续阅读课程。'};
 const audit=await readSeriesCanonAudit(db,task.planId),row=audit.rows.find(r=>r.id===task.id);
 if(!row||!candidate.paragraphs?.length)return {applicable:true,items:[],notice:'正文证据不可用，请重新核查课程。',unverified:true};
 const paragraphs=candidate.paragraphs,images=candidate.illustrations??[];
 // A proposed replacement is a candidate, not the previously published article.
 const proposed:CanonAuditRow={...row,source:'original',documentId:null,bodySnapshot:JSON.stringify(paragraphs),images,imageBriefs:Array.from({length:paragraphs.length+1},(_,slot)=>({slot,...buildSeriesImageBrief(audit.canon,candidate.title,paragraphs,slot)}))};
 const fingerprints=await reviewFingerprints({...audit,rows:[proposed]});
 const history=await db.studioVisualReview.findMany({where:{planId:task.planId,taskId:task.id},orderBy:[{createdAt:'desc'},{id:'desc'}],distinct:['slot']});
 const items=images.map(image=>{const refs=proposed.imageBriefs.find(b=>b.slot===image.paragraph)?.references??[];const verified=!!fingerprints.get(image.src)&&refs.every(r=>!!fingerprints.get(r.path));return {slot:image.paragraph,path:image.src,...preflightDecision(history.find(h=>h.slot===image.paragraph),visualEvidence(audit.canon,proposed,image.paragraph,fingerprints),verified)}});
 return {applicable:true,planId:task.planId,items,notice:images.length?'视觉预检为人工出版提供依据。':'当前候选尚无配图。',unverified:!images.length};
}

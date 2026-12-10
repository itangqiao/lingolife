import {createHash} from 'node:crypto';
import {BadRequestException,ConflictException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {readSeriesCanonAudit} from './studio-series-canon';
import {verifyStoryMediaFile} from './studio-media';
import {safeIllustrationPath} from './studio-reading-illustrations';
import type {CanonAuditRow,SeriesCanon} from './studio-series-canon-rules';
const categories=['appearance','wardrobe','setting','style','context','other'];
export function visualEvidence(canon:SeriesCanon|null,row:CanonAuditRow,slot:number){
 const image=row.images.find(i=>i.paragraph===slot);
 if(!image||row.source==='unavailable'||!row.bodySnapshot)return null;
 return createHash('sha256').update(JSON.stringify([canon,row.source,row.documentId,row.bodySnapshot,image])).digest('hex');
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
export async function readVisualReviews(db:PrismaClient,id:string){
 const audit=await readSeriesCanonAudit(db,id);
 const history=await db.studioVisualReview.findMany({where:{planId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500});
 const items=audit.rows.flatMap(row=>row.images.map(image=>{const evidence=visualEvidence(audit.canon,row,image.paragraph);const latest=history.find(h=>h.taskId===row.id&&h.slot===image.paragraph);return {taskId:row.id,slot:image.paragraph,path:image.src,bodySnapshot:row.bodySnapshot,source:row.source,image,evidence,review:latest?.evidence===evidence?latest:null,stale:!!latest&&latest.evidence!==evidence}}));
 return {items};
}
export async function saveVisualReviews(db:PrismaClient,id:string,raw:unknown){
 let input:ReturnType<typeof parseVisualReview>;try{input=parseVisualReview(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'审核无效')}
 const audit=await readSeriesCanonAudit(db,id);
 for(const item of input.items){const row=audit.rows.find(r=>r.id===item.taskId),image=row?.images.find(i=>i.paragraph===item.slot);if(!row||!image||visualEvidence(audit.canon,row,item.slot)!==item.evidence)throw new ConflictException('内容已更新，请刷新审核');if(input.status==='passed'&&(!safeIllustrationPath(image.src)||!await verifyStoryMediaFile(image.src,'image')))throw new ConflictException('图片不可用，无法通过审核')}
 await db.$transaction(input.items.map(item=>db.studioVisualReview.create({data:{planId:id,...item,status:input.status,categories:input.categories,note:input.note}})));
 return readVisualReviews(db,id);
}

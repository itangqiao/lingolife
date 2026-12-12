import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import {resolveReadingLabPassage,readPublishedReadingLabVersions} from '../../reading/materials/reading-lab-publications';
import {createReadingLabPassageEnvelope,parseReadingLabPassageEnvelope,isIndependentReadingLabId,validateIndependentReadingLabContent,type ReadingLabPassageEnvelope} from '../../reading/materials/reading-lab-publication-contract';

const kind='reading-lab-draft';
const publishedAsset=(id:string)=>'lab:'+id;
const supportedId=(id:string)=>isIndependentReadingLabId(id)||readingPassages.some(p=>p.id===id);
type DraftGeneration={kind:typeof kind;assetId:string;version:number;envelope:ReadingLabPassageEnvelope};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function generation(v:unknown):DraftGeneration|null{
 if(!record(v)||v.kind!==kind||typeof v.assetId!=='string'||!Number.isSafeInteger(v.version)||Number(v.version)<1)return null;
 try{const passage=parseReadingLabPassageEnvelope(v.envelope);if(passage.id!==v.assetId||!supportedId(v.assetId))return null}catch{return null}
 return v as unknown as DraftGeneration;
}
async function drafts(db:PrismaClient){
 const rows=await db.readingDocument.findMany({where:{studioContent:{is:null},generation:{path:['kind'],equals:kind}},orderBy:[{updatedAt:'desc'},{id:'desc'}],select:{id:true,name:true,generation:true,updatedAt:true,createdAt:true}});
 return rows.flatMap(row=>{const g=generation(row.generation);return g?[{row,g}]:[]});
}
export function parseLabDraftInput(raw:unknown){
 if(!record(raw)||typeof raw.assetId!=='string'||!raw.assetId.trim()||raw.assetId.length>160)throw new BadRequestException('阅读材料 ID 无效');
 if(!supportedId(raw.assetId))throw new NotFoundException('阅读材料 ID 不属于固定教材或独立教材命名空间');
 let passage;
 try{passage=parseReadingLabPassageEnvelope(raw.envelope);validateIndependentReadingLabContent(passage)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'阅读材料快照无效')}
 if(passage.id!==raw.assetId)throw new BadRequestException('材料身份与原始目录不匹配');
 if(raw.draftId!==undefined&&(typeof raw.draftId!=='string'||!raw.draftId.trim()||raw.draftId.length>160))throw new BadRequestException('草稿 ID 无效');
 if(raw.expectedVersion!==undefined&&(!Number.isSafeInteger(raw.expectedVersion)||Number(raw.expectedVersion)<1))throw new BadRequestException('草稿版本无效');
 return {assetId:passage.id,passage,envelope:raw.envelope as ReadingLabPassageEnvelope,draftId:raw.draftId as string|undefined,expectedVersion:raw.expectedVersion as number|undefined};
}
export async function previewReadingLabImport(db:PrismaClient,raw:unknown){
 if(!record(raw)||!Array.isArray(raw.ids)||raw.ids.length<1||raw.ids.length>100||raw.ids.some(x=>typeof x!=='string'||x.length>160)||new Set(raw.ids).size!==raw.ids.length)throw new BadRequestException('请选择 1–100 条不重复的阅读材料');
 const ids=raw.ids as string[],unknown=ids.filter(id=>!readingPassages.some(p=>p.id===id));
 if(unknown.length)throw new NotFoundException('部分固定阅读材料不存在：'+unknown.join(', '));
 const assets=ids.map(id=>publishedAsset(id));
 const [sessions,publications,existingDrafts]=await Promise.all([
  db.readingLabSession.groupBy({by:['passageId','passageDigest','level'],where:{passageId:{in:ids}},_count:{_all:true}}),
  db.studioReadingPublication.findMany({where:{assetId:{in:assets}},select:{documentId:true,assetId:true,digest:true,level:true,createdAt:true,document:{select:{name:true}}}}),
  drafts(db)
 ]);
 const items=ids.map(id=>{
  const passage=readingPassages.find(p=>p.id===id)!;
  const envelope={format:1 as const,passageJson:JSON.stringify(passage),digest:createHash('sha256').update(JSON.stringify(passage)).digest('hex')};
  const published=publications.filter(p=>p.assetId===publishedAsset(id));
  const draft=existingDrafts.find(d=>d.g.assetId===id);
  const history=sessions.filter(s=>s.passageId===id);
  return {id,level:passage.level,title:passage.title,digest:envelope.digest,paragraphs:passage.paragraphs.length,questions:passage.questions.length,historySessions:history.reduce((n,s)=>n+s._count._all,0),matchingHistory:history.filter(s=>s.passageDigest===envelope.digest).reduce((n,s)=>n+s._count._all,0),otherHistoricalVersions:history.filter(s=>s.passageDigest!==envelope.digest).reduce((n,s)=>n+s._count._all,0),publishedVersions:published.length,alreadyPublished:published.some(p=>p.digest===envelope.digest),draftId:draft?.row.id??null,draftVersion:draft?.g.version??null,ready:!published.some(p=>p.digest===envelope.digest)}; 
 });
 return {items,totals:{selected:items.length,historySessions:items.reduce((n,x)=>n+x.historySessions,0),matchingHistory:items.reduce((n,x)=>n+x.matchingHistory,0),alreadyPublished:items.filter(x=>x.alreadyPublished).length,withDraft:items.filter(x=>x.draftId).length},notice:'只读取文章目录、发布元数据及训练身份计数；不读取答案、查词内容或个人学习数据。预演不会写入数据库。'};
}
async function createParsedLabDraft(tx:Prisma.TransactionClient,input:ReturnType<typeof parseLabDraftInput>){
 const saved=await tx.readingDocument.create({data:{name:input.passage.title,text:input.passage.paragraphs.join('\n\n'),generation:{kind,assetId:input.assetId,version:1,envelope:input.envelope} as unknown as Prisma.InputJsonValue}});
 return {draftId:saved.id,assetId:input.assetId,version:1,digest:input.envelope.digest,updatedAt:saved.updatedAt};
}
export async function saveReadingLabDraft(db:PrismaClient,raw:unknown){
 const input=parseLabDraftInput(raw),text=input.passage.paragraphs.join('\n\n');
 return db.$transaction(async tx=>{
  if(input.draftId){
   const row=await tx.readingDocument.findUnique({where:{id:input.draftId},include:{studioContent:true}});
   const g=generation(row?.generation);
   if(!row||row.studioContent||!g||g.assetId!==input.assetId)throw new NotFoundException('可编辑的阅读草稿不存在');
   if(g.version!==input.expectedVersion)throw new ConflictException('草稿版本已变化，请重新读取');
   const next={kind,assetId:input.assetId,version:g.version+1,envelope:input.envelope};
   const saved=await tx.readingDocument.update({where:{id:row.id},data:{name:input.passage.title,text,generation:next as unknown as Prisma.InputJsonValue}});
   return {draftId:saved.id,assetId:input.assetId,version:g.version+1,digest:input.envelope.digest,updatedAt:saved.updatedAt};
  }
  if(input.expectedVersion!==undefined)throw new BadRequestException('新建草稿不能携带已有版本号');
  const existing=await tx.readingDocument.findFirst({where:{studioContent:{is:null},AND:[{generation:{path:['kind'],equals:kind}},{generation:{path:['assetId'],equals:input.assetId}}]},select:{id:true}});
  if(existing)throw new ConflictException('该材料已有草稿，请打开现有草稿继续编辑');
  return createParsedLabDraft(tx,input);
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000});
}
export async function readReadingLabDraft(db:PrismaClient,id:string){
 const row=await db.readingDocument.findUnique({where:{id},include:{studioContent:true}});
 const g=generation(row?.generation);
 if(!row||row.studioContent||!g)throw new NotFoundException('阅读草稿不存在');
 return {draftId:row.id,assetId:g.assetId,version:g.version,envelope:g.envelope,name:row.name,updatedAt:row.updatedAt};
}
export async function markReadingLabDraftReviewed(db:PrismaClient,id:string,expectedVersion:number){
 if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw new BadRequestException('审核草稿版本无效');
 return db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "ReadingDocument" WHERE id = ${id} FOR UPDATE`;
  const row=await tx.readingDocument.findUnique({where:{id},include:{studioContent:true}});
  const g=generation(row?.generation);
  if(!row||row.studioContent||!g)throw new NotFoundException('阅读草稿不存在');
  if(g.version!==expectedVersion)throw new ConflictException('审核期间草稿已更新，请重新审核');
  const saved=await tx.readingDocument.update({where:{id},data:{generation:{...g,reviewedVersion:g.version} as unknown as Prisma.InputJsonValue}});
  return {draftId:id,reviewedVersion:g.version,updatedAt:saved.updatedAt};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15000});
}
export async function publishReadingLabDraft(db:PrismaClient,id:string,raw:unknown){
 if(!record(raw)||!Number.isSafeInteger(raw.expectedVersion)||Number(raw.expectedVersion)<1||raw.confirmed!==true)throw new BadRequestException('需要有效草稿版本及人工发布确认');
 try{return await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "ReadingDocument" WHERE id = ${id} FOR UPDATE`;
  const row=await tx.readingDocument.findUnique({where:{id},include:{studioContent:true}});
  if(!row)throw new NotFoundException('阅读草稿不存在');
  const stored=row.generation;
  if(record(stored)&&stored.kind==='reading-lab-published'&&typeof stored.assetId==='string'&&typeof stored.digest==='string'&&stored.version===raw.expectedVersion){
   const prior=await tx.studioReadingPublication.findUnique({where:{assetId_digest:{assetId:publishedAsset(stored.assetId),digest:stored.digest}},select:{documentId:true,digest:true}});
   if(prior)return {documentId:prior.documentId,assetId:publishedAsset(stored.assetId),digest:prior.digest,unchanged:true};
  }
  const g=generation(stored);
  if(row.studioContent||!g)throw new NotFoundException('阅读草稿不存在或已发布');
  if(g.version!==raw.expectedVersion)throw new ConflictException('草稿已更新，请重新审核');
  if((stored as Record<string,unknown>).reviewedVersion!==g.version)throw new ConflictException('当前草稿版本尚未完成审核，请重新审核');
  const review=await tx.studioContentReview.findUnique({where:{targetKey:'reading:'+id}});
  if(review?.status!=='approved'||!Array.isArray(review.checks)||review.checks.length!==4)throw new ConflictException('阅读内容须完成四项质量审核并获批准后发布');
  const passage=parseReadingLabPassageEnvelope(g.envelope);
  validateIndependentReadingLabContent(passage);
  const assetId=publishedAsset(g.assetId);
  const existing=await tx.studioReadingPublication.findUnique({where:{assetId_digest:{assetId,digest:g.envelope.digest}}});
  if(existing){await tx.readingDocument.update({where:{id},data:{generation:{kind:'reading-lab-published',assetId:g.assetId,version:g.version,digest:g.envelope.digest} as Prisma.InputJsonValue}});return {documentId:existing.documentId,assetId,digest:g.envelope.digest,unchanged:true};}
  const publication=await tx.studioReadingPublication.create({data:{documentId:id,assetId,digest:g.envelope.digest,level:passage.level,candidate:g.envelope as unknown as Prisma.InputJsonValue}});
  await tx.readingDocument.update({where:{id},data:{generation:{kind:'reading-lab-published',assetId:g.assetId,version:g.version,digest:g.envelope.digest} as Prisma.InputJsonValue}});
  return {documentId:publication.documentId,assetId,digest:publication.digest,unchanged:false};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}
 catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('阅读版本或审核状态已变化，请刷新');throw e}
}

export async function listReadingLabDrafts(db:PrismaClient){
 const rows=await drafts(db);
 return {items:rows.map(({row,g})=>({draftId:row.id,assetId:g.assetId,version:g.version,title:row.name,digest:g.envelope.digest,updatedAt:row.updatedAt})),total:rows.length,limited:false};
}

export async function listReadingLabSources(db:PrismaClient){
 const [versions,existingDrafts]=await Promise.all([readPublishedReadingLabVersions(db),drafts(db)]);
 const latest=new Map<string,(typeof readingPassages)[number]>();
 const counts=new Map<string,number>();
 for(const passage of versions.values()){
  if(!supportedId(passage.id))continue;
  counts.set(passage.id,(counts.get(passage.id)??0)+1);
  if(!latest.has(passage.id))latest.set(passage.id,passage);
 }
 const originals=new Map(readingPassages.map(p=>[p.id,p]));
 const draftMap=new Map(existingDrafts.map(d=>[d.g.assetId,d]));
 const ids=[...new Set([...originals.keys(),...latest.keys(),...draftMap.keys()])];
 const sessions=ids.length?await db.readingLabSession.groupBy({by:['passageId'],where:{passageId:{in:ids}},_count:{_all:true}}):[];
 const history=new Map(sessions.map(s=>[s.passageId,s._count._all]));
 const items=ids.map(id=>{
  const draft=draftMap.get(id),published=latest.get(id);
  const current=published??originals.get(id)??parseReadingLabPassageEnvelope(draft!.g.envelope);
  return {id,level:current.level,title:current.title,digest:createReadingLabPassageEnvelope(current).digest,paragraphs:current.paragraphs.length,questions:current.questions.length,words:current.paragraphs.join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0,historySessions:history.get(id)??0,publishedVersions:counts.get(id)??0,alreadyPublished:!!published,draftId:draft?.row.id??null,draftVersion:draft?.g.version??null};
 }).sort((a,b)=>a.level.localeCompare(b.level)||a.id.localeCompare(b.id));
 return {items,total:items.length};
}
export async function readReadingLabSource(db:PrismaClient,id:string){
 if(!supportedId(id))throw new NotFoundException('阅读材料不存在');
 const original=readingPassages.find(p=>p.id===id);
 let current=await resolveReadingLabPassage(db,id);
 const isPublished=!!current&&current!==original;
 if(!current){
  const row=await db.readingDocument.findFirst({where:{studioContent:{is:null},AND:[{generation:{path:['kind'],equals:kind}},{generation:{path:['assetId'],equals:id}}]},select:{generation:true}});
  const g=generation(row?.generation);
  if(g)current=parseReadingLabPassageEnvelope(g.envelope);
 }
 if(!current)throw new NotFoundException('阅读材料不存在');
 return {assetId:id,envelope:createReadingLabPassageEnvelope(current),isPublished,title:current.title,level:current.level};
}

export async function readReadingLabDraftReview(db:PrismaClient,id:string){
 const row=await db.readingDocument.findUnique({where:{id},select:{id:true,generation:true,studioContent:{select:{documentId:true}}}});
 const g=generation(row?.generation);
 if(!row||row.studioContent||!g)throw new NotFoundException('阅读草稿不存在');
 const review=await db.studioContentReview.findUnique({where:{targetKey:'reading:'+id}});
 return {review:review?{status:review.status,priority:review.priority,tags:review.tags,checks:review.checks,note:review.note,version:review.version}:{status:'pending',priority:'normal',tags:[],checks:[],note:'',version:0},draftVersion:g.version,reviewedVersion:record(row.generation)?row.generation.reviewedVersion??null:null};
}

/** Independent imports only create new V1 drafts. Existing identities are never rewritten. */
export function parseIndependentLabBatch(raw:unknown){
 if(!record(raw)||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>25)throw new BadRequestException('每批须包含 1–25 篇独立教材');
 const items=raw.items.map(item=>{
  if(!record(item)||Object.keys(item).some(k=>k!=='assetId'&&k!=='envelope'))throw new BadRequestException('批量导入只接受教材身份及快照');
  const parsed=parseLabDraftInput(item);
  if(!isIndependentReadingLabId(parsed.assetId))throw new BadRequestException('批量导入仅支持独立教材');
  return parsed;
 });
 if(new Set(items.map(x=>x.assetId)).size!==items.length)throw new BadRequestException('批次内教材身份重复');
 if(items.reduce((sum,x)=>sum+x.envelope.passageJson.length,0)>500000)throw new BadRequestException('批量教材正文与题目总长度超过限制');
 return items;
}
type LabBatchInput=ReturnType<typeof parseIndependentLabBatch>;
async function inspectIndependentLabBatch(tx:Prisma.TransactionClient,items:LabBatchInput){
 const ids=items.map(x=>x.assetId);
 const [draftRows,publications,history,allDrafts,allPublished]=await Promise.all([
  tx.readingDocument.findMany({where:{AND:[{generation:{path:['kind'],equals:kind}},{OR:ids.map(id=>({generation:{path:['assetId'],equals:id}}))}]},select:{id:true,generation:true,studioContent:{select:{documentId:true}}}}),
  tx.studioReadingPublication.findMany({where:{assetId:{in:ids.map(publishedAsset)}},select:{assetId:true,digest:true,documentId:true},orderBy:[{assetId:'asc'},{digest:'asc'}]}),
  tx.readingLabSession.groupBy({by:['passageId'],where:{passageId:{in:ids}},_count:{_all:true}}),
  tx.readingDocument.findMany({where:{studioContent:{is:null},generation:{path:['kind'],equals:kind}},select:{generation:true}}),
  readPublishedReadingLabVersions(tx)
 ]);
 // Compare normalized whole bodies across the batch, static material, drafts and immutable publications.
 // Different levels may legitimately reuse a body; require explicit acknowledgment instead of replacing content.
 const bodyKey=(p:(typeof readingPassages)[number])=>createHash('sha256').update(p.paragraphs.join(' ').normalize('NFKC').replace(/\s+/gu,' ').trim().toLowerCase()).digest('hex');
 const byBody=new Map<string,Map<string,{assetId:string;title:string;level:string;source:string}>>();
 function index(p:(typeof readingPassages)[number],source:string){
  const key=bodyKey(p),matches=byBody.get(key)??new Map();
  matches.set(p.id+'\u0000'+source,{assetId:p.id,title:p.title,level:p.level,source});byBody.set(key,matches);
 }
 for(const p of readingPassages)index(p,'static');
 for(const p of allPublished.values())index(p,'published');
 for(const row of allDrafts){const g=generation(row.generation);if(g)index(parseReadingLabPassageEnvelope(g.envelope),'draft')}
 for(const input of items)index(input.passage,'batch');
 const rows=items.map(input=>{
  const matching=draftRows.filter(d=>record(d.generation)&&d.generation.assetId===input.assetId);
  const draft=matching.length===1?matching[0]:null,g=generation(draft?.generation);
  const published=publications.filter(p=>p.assetId===publishedAsset(input.assetId));
  const identical=published.find(p=>p.digest===input.envelope.digest);
  const historySessions=history.find(h=>h.passageId===input.assetId)?._count._all??0;
  const status=matching.length
   ?matching.length===1&&draft&&!draft.studioContent&&g&&g.envelope.digest===input.envelope.digest?'existing-draft':'conflict'
   :identical?'existing-publication':published.length||historySessions?'conflict':'create';
  const duplicates=[...(byBody.get(bodyKey(input.passage))?.values()??[])].filter(p=>p.assetId!==input.assetId).sort((a,b)=>a.assetId.localeCompare(b.assetId)||a.source.localeCompare(b.source));
  return {assetId:input.assetId,title:input.passage.title,level:input.passage.level,digest:input.envelope.digest,status,duplicates,draftId:draft?.id??null,draftVersion:g?.version??null,draftDigest:g?.envelope.digest??null,publicationDigests:published.map(p=>p.digest),publishedDocumentId:identical?.documentId??null,historySessions};
 });
 const previewToken=createHash('sha256').update(JSON.stringify(rows)).digest('hex');
 return {items:rows,previewToken,ready:rows.every(r=>r.status!=='conflict'),requiresDuplicateConfirmation:rows.some(r=>r.status==='create'&&r.duplicates.length>0),totals:{selected:rows.length,create:rows.filter(r=>r.status==='create').length,existing:rows.filter(r=>r.status.startsWith('existing')).length,conflicts:rows.filter(r=>r.status==='conflict').length}};
}
export async function previewIndependentLabBatch(db:PrismaClient,raw:unknown){
 const items=parseIndependentLabBatch(raw);
 return db.$transaction(tx=>inspectIndependentLabBatch(tx,items),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000});
}
export async function importIndependentLabBatch(db:PrismaClient,raw:unknown){
 if(!record(raw)||raw.confirmed!==true||typeof raw.previewToken!=='string'||! /^[a-f0-9]{64}$/.test(raw.previewToken))throw new BadRequestException('需要批次预演摘要和人工确认');
 const items=parseIndependentLabBatch(raw);
 try{
  return await db.$transaction(async tx=>{
   const preview=await inspectIndependentLabBatch(tx,items);
   if(!preview.ready)throw new ConflictException('教材身份已有不同内容或历史，请在编辑器中处理');
   // Replaying an entirely identical import is a no-op even after the original preview changes.
   if(preview.totals.create&&preview.previewToken!==raw.previewToken)throw new ConflictException('预演状态已变化，请重新预演');
   if(preview.requiresDuplicateConfirmation&&raw.duplicateConfirmed!==true)throw new ConflictException('存在跨教材正文重复，请确认保留后重新导入');
   const receipts=[];
   for(const [index,row] of preview.items.entries()){
    if(row.status==='create'){
     const saved=await createParsedLabDraft(tx,items[index]);
     receipts.push({assetId:row.assetId,draftId:saved.draftId,status:'created',digest:saved.digest});
    }else receipts.push({assetId:row.assetId,draftId:row.draftId,status:row.status,digest:row.digest,publishedDocumentId:row.publishedDocumentId});
   }
   return {items:receipts,created:preview.totals.create,unchanged:preview.totals.existing};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000});
 }catch(e){
  if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('批量导入发生并发修改，请重新预演');
  throw e;
 }
}

import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {readingPassages} from './reading-lab-content';
import {resolveReadingLabPassage} from './reading-lab-publications';
import {createReadingLabPassageEnvelope,parseReadingLabPassageEnvelope,type ReadingLabPassageEnvelope} from './reading-lab-publication-contract';

const kind='reading-lab-draft';
const publishedAsset=(id:string)=>'lab:'+id;
type DraftGeneration={kind:typeof kind;assetId:string;version:number;envelope:ReadingLabPassageEnvelope};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function generation(v:unknown):DraftGeneration|null{
 if(!record(v)||v.kind!==kind||typeof v.assetId!=='string'||!Number.isSafeInteger(v.version)||Number(v.version)<1)return null;
 try{const passage=parseReadingLabPassageEnvelope(v.envelope);if(passage.id!==v.assetId||!readingPassages.some(p=>p.id===v.assetId))return null}catch{return null}
 return v as unknown as DraftGeneration;
}
async function drafts(db:PrismaClient){
 const rows=await db.readingDocument.findMany({where:{studioContent:{is:null},generation:{path:['kind'],equals:kind}},orderBy:[{updatedAt:'desc'},{id:'desc'}],take:1000,select:{id:true,name:true,text:true,generation:true,updatedAt:true,createdAt:true}});
 return rows.flatMap(row=>{const g=generation(row.generation);return g?[{row,g}]:[]});
}
export function parseLabDraftInput(raw:unknown){
 if(!record(raw)||typeof raw.assetId!=='string'||!raw.assetId.trim()||raw.assetId.length>160)throw new BadRequestException('阅读材料 ID 无效');
 const original=readingPassages.find(p=>p.id===raw.assetId);
 if(!original)throw new NotFoundException('固定阅读材料不存在');
 let passage;
 try{passage=parseReadingLabPassageEnvelope(raw.envelope)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'阅读材料快照无效')}
 if(passage.id!==original.id)throw new BadRequestException('材料身份与原始目录不匹配');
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
  const existing=(await tx.readingDocument.findMany({where:{studioContent:{is:null},generation:{path:['kind'],equals:kind}},select:{id:true,generation:true},take:1000})).find(r=>generation(r.generation)?.assetId===input.assetId);
  if(existing)throw new ConflictException('该材料已有草稿，请打开现有草稿继续编辑');
  const saved=await tx.readingDocument.create({data:{name:input.passage.title,text,generation:{kind,assetId:input.assetId,version:1,envelope:input.envelope} as unknown as Prisma.InputJsonValue}});
  return {draftId:saved.id,assetId:input.assetId,version:1,digest:input.envelope.digest,updatedAt:saved.updatedAt};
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
 return {items:rows.map(({row,g})=>({draftId:row.id,assetId:g.assetId,version:g.version,title:row.name,digest:g.envelope.digest,updatedAt:row.updatedAt})),total:rows.length,limited:rows.length===1000};
}

export async function listReadingLabSources(db:PrismaClient){
 const ids=readingPassages.map(p=>p.id),assets=ids.map(publishedAsset);
 const [sessions,publications,existingDrafts]=await Promise.all([
  db.readingLabSession.groupBy({by:['passageId','passageDigest','level'],where:{passageId:{in:ids}},_count:{_all:true}}),
  db.studioReadingPublication.findMany({where:{assetId:{in:assets}},orderBy:[{createdAt:'desc'},{documentId:'desc'}],select:{documentId:true,assetId:true,digest:true,level:true,candidate:true,createdAt:true}}),
  drafts(db)
 ]);
 return {items:readingPassages.map(original=>{
  const versions=publications.filter(x=>x.assetId===publishedAsset(original.id));
  let current=original,latestDigest:string|null=null;
  for(const version of versions){
   try{
    const candidate=parseReadingLabPassageEnvelope(version.candidate);
    const digest=createHash('sha256').update(JSON.stringify(candidate)).digest('hex');
    if(candidate.id===original.id&&candidate.level===version.level&&digest===version.digest){current=candidate;latestDigest=version.digest;break}
   }catch{}
  }
  const history=sessions.filter(x=>x.passageId===original.id);
  const draft=existingDrafts.find(x=>x.g.assetId===original.id);
  return {id:original.id,level:current.level,title:current.title,digest:latestDigest??createHash('sha256').update(JSON.stringify(original)).digest('hex'),paragraphs:current.paragraphs.length,questions:current.questions.length,words:current.paragraphs.join(' ').match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)?.length??0,historySessions:history.reduce((n,x)=>n+x._count._all,0),publishedVersions:versions.length,alreadyPublished:latestDigest!==null,draftId:draft?.row.id??null,draftVersion:draft?.g.version??null};
 }).sort((a,b)=>a.level.localeCompare(b.level)||a.id.localeCompare(b.id)),total:readingPassages.length};
}
export async function readReadingLabSource(db:PrismaClient,id:string){
 const original=readingPassages.find(p=>p.id===id);
 if(!original)throw new NotFoundException('固定阅读材料不存在');
 const current=await resolveReadingLabPassage(db,id);
 if(!current)throw new NotFoundException('当前发布版本不存在');
 return {assetId:id,envelope:createReadingLabPassageEnvelope(current),isPublished:current!==original,title:current.title,level:current.level};
}

export async function readReadingLabDraftReview(db:PrismaClient,id:string){
 const row=await db.readingDocument.findUnique({where:{id},select:{id:true,generation:true,studioContent:{select:{documentId:true}}}});
 const g=generation(row?.generation);
 if(!row||row.studioContent||!g)throw new NotFoundException('阅读草稿不存在');
 const review=await db.studioContentReview.findUnique({where:{targetKey:'reading:'+id}});
 return {review:review?{status:review.status,priority:review.priority,tags:review.tags,checks:review.checks,note:review.note,version:review.version}:{status:'pending',priority:'normal',tags:[],checks:[],note:'',version:0},draftVersion:g.version,reviewedVersion:record(row.generation)?row.generation.reviewedVersion??null:null};
}

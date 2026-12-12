import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {interactiveContentDigest,interactiveRevisionId} from './studio-interactive-revisions';
type Db=PrismaClient|Prisma.TransactionClient;
type Choice={reply:string;outcome:string;trust:number;closeness:number;cooperation:number;relationship?:'friends'|'dating'|'study-partners'};
type Followup={eventId:string;choices:number[];delayDays:number};
export type WorldEventContent={title:string;category:string;message:string;choices:Choice[];after?:Followup;minTrust?:number;optionalRomance?:boolean};
const categories=new Set(['friendship','work','home','education','daily','community']);
const relationships=new Set(['friends','dating','study-partners']);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
function requiredText(v:unknown,label:string,max:number){if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))throw new BadRequestException(label+'无效');return v.trim()}
function integer(v:unknown,label:string,min:number,max:number){if(!Number.isSafeInteger(v)||Number(v)<min||Number(v)>max)throw new BadRequestException(label+'范围无效');return Number(v)}
export function parseWorldEventContent(raw:unknown):WorldEventContent{
 if(!record(raw))throw new BadRequestException('世界事件内容必须为对象');
 const allowed=new Set(['title','category','message','choices','after','minTrust','optionalRomance']);
 if(Object.keys(raw).some(k=>!allowed.has(k)))throw new BadRequestException('世界事件包含未支持字段');
 const title=requiredText(raw.title,'事件标题',160),category=requiredText(raw.category,'事件分类',32),message=requiredText(raw.message,'事件引导语',1200);
 if(!categories.has(category))throw new BadRequestException('事件分类无效');
 if(!Array.isArray(raw.choices)||raw.choices.length<2||raw.choices.length>4)throw new BadRequestException('每个事件需要 2–4 个选择');
 const choices=raw.choices.map((value,index)=>{
  if(!record(value))throw new BadRequestException('选项 '+(index+1)+' 格式无效');
  const keys=new Set(['reply','outcome','trust','closeness','cooperation','relationship']);
  if(Object.keys(value).some(k=>!keys.has(k)))throw new BadRequestException('选项包含未支持字段');
  const result:Choice={reply:requiredText(value.reply,'选项回复',600),outcome:requiredText(value.outcome,'选项结果',1000),trust:integer(value.trust,'信任变化',0,5),closeness:integer(value.closeness,'亲密变化',0,5),cooperation:integer(value.cooperation,'合作变化',0,5)};
  if(value.relationship!==undefined){if(typeof value.relationship!=='string'||!relationships.has(value.relationship))throw new BadRequestException('关系结果无效');result.relationship=value.relationship as Choice['relationship']}
  return result;
 });
 let after:Followup|undefined;
 if(raw.after!==undefined){
  if(!record(raw.after)||Object.keys(raw.after).some(k=>!['eventId','choices','delayDays'].includes(k)))throw new BadRequestException('后续事件条件格式无效');
  const eventId=requiredText(raw.after.eventId,'前置事件 ID',160);
  if(!Array.isArray(raw.after.choices)||raw.after.choices.length<1||raw.after.choices.length>4)throw new BadRequestException('前置选项条件无效');
  const selected=raw.after.choices.map(x=>integer(x,'前置选项序号',0,3));
  if(new Set(selected).size!==selected.length)throw new BadRequestException('前置选项序号重复');
  after={eventId,choices:selected,delayDays:integer(raw.after.delayDays,'等待天数',1,365)};
 }
 const minTrust=raw.minTrust===undefined?undefined:integer(raw.minTrust,'最低信任值',0,100);
 if(raw.optionalRomance!==undefined&&typeof raw.optionalRomance!=='boolean')throw new BadRequestException('可选关系标记无效');
 return {title,category,message,choices,...(after?{after}:{}),...(minTrust===undefined?{}:{minTrust}),...(raw.optionalRomance===undefined?{}:{optionalRomance:raw.optionalRomance as boolean})};
}
const key=(id:string,version:number)=>'interactive:world-event:'+id+':'+version;
function revisionStatus(status:string){return status==='published'?'published':status==='approved'?'approved':status==='in-review'?'in-review':status==='revision-requested'?'revision-requested':'draft'}
async function sourceEvent(tx:Db,id:string){
 const row=await tx.storyWorldEvent.findUnique({where:{id},include:{chapter:{select:{id:true,level:true,chapterIndex:true}},character:{select:{id:true,name:true,level:true}}}});
 if(!row)throw new NotFoundException('世界事件不存在');
 return row;
}
async function ensureBaseline(tx:Db,event:Awaited<ReturnType<typeof sourceEvent>>){
 const content=event.content,digest=interactiveContentDigest(content);
 const prior=await tx.studioInteractiveAssetRevision.findUnique({where:{assetType_assetId_version:{assetType:'world-event',assetId:event.id,version:1}}});
 if(prior){if(prior.digest!==digest||!prior.isBaseline||prior.status!=='published')throw new ConflictException('V1 基线与原始世界事件不一致，已停止编辑');return prior}
 return tx.studioInteractiveAssetRevision.create({data:{id:interactiveRevisionId('world-event',event.id,1),assetType:'world-event',assetId:event.id,version:1,content:content as Prisma.InputJsonValue,digest,status:'published',isBaseline:true,publishedAt:new Date()}});
}
function mapRevision(r:{id:string;version:number;content:Prisma.JsonValue;digest:string;status:string;isBaseline:boolean;restoredFromVersion:number|null;createdAt:Date;publishedAt:Date|null}){
 return {...r,status:revisionStatus(r.status),content:r.content};
}
function verifiedContent(row:{content:Prisma.JsonValue;digest:string}){
 const content=parseWorldEventContent(row.content);
 if(interactiveContentDigest(content)!==row.digest)throw new ConflictException('世界事件修订内容指纹校验失败');
 return content;
}
export async function listWorldEventWorkspace(db:PrismaClient){
 const [events,revisions,decisions]=await db.$transaction([
  db.storyWorldEvent.findMany({orderBy:[{chapter:{level:'asc'}},{chapter:{chapterIndex:'asc'}},{id:'asc'}],include:{chapter:{select:{level:true,chapterIndex:true}},character:{select:{name:true}}}}),
  db.studioInteractiveAssetRevision.findMany({where:{assetType:'world-event'},orderBy:[{assetId:'asc'},{version:'desc'}]}),
  tx.$queryRaw<{eventId:string;count:bigint}[]>`SELECT "eventId", COUNT(*) AS count FROM "StoryWorldDecision" GROUP BY "eventId"`
 ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 const byId=new Map<string,typeof revisions>();
 for(const r of revisions){const rows=byId.get(r.assetId)||[];rows.push(r);byId.set(r.assetId,rows)}
 const history=new Map(decisions.map(row=>[row.eventId,Number(row.count)]));
 return {items:events.map(e=>{const versions=byId.get(e.id)||[],latest=versions[0],published=versions.find(v=>v.status==='published');return {id:e.id,title:latest&&record(latest.content)?String(latest.content.title):String((e.content as Record<string,unknown>).title??e.id),level:e.chapter.level,chapterIndex:e.chapter.chapterIndex,character:e.character.name,historyCount:history.get(e.id)||0,version:latest?.version??0,status:latest?revisionStatus(latest.status):'baseline-pending',latestDigest:latest?.digest??null,publishedVersion:published?.version??null,versions:versions.length}}),totals:{events:events.length,withBaseline:events.filter(e=>(byId.get(e.id)||[]).some(v=>v.isBaseline)).length,withDraft:events.filter(e=>(byId.get(e.id)||[]).some(v=>v.status!=='published')).length,decisions:decisions.reduce((n,row)=>n+Number(row.count),0)},learnerRuntime:'当前学习端仍读取原始 StoryWorldEvent.content；CMS 发布版本将在 P0-D 单独切换消费者。'};
}
export async function readWorldEventWorkspace(db:PrismaClient,id:string){
 return db.$transaction(async tx=>{
  const event=await sourceEvent(tx,id);
  const [versions,history,historyCount]=await Promise.all([
   tx.studioInteractiveAssetRevision.findMany({where:{assetType:'world-event',assetId:id},orderBy:{version:'desc'}}),
   tx.storyWorldDecision.findMany({where:{eventId:id},orderBy:[{createdAt:'desc'},{id:'desc'}],take:50,select:{id:true,day:true,choice:true,revisionId:true,snapshot:true,createdAt:true}}),
   tx.storyWorldDecision.count({where:{eventId:id}})
  ]);
  return {asset:{id:event.id,level:event.chapter.level,chapterId:event.chapterId,chapterIndex:event.chapter.chapterIndex,characterId:event.characterId,character:event.character.name,sourceContent:event.content,historyCount},versions:versions.map(mapRevision),history:history.map(h=>({id:h.id,day:h.day,choice:h.choice,revisionId:h.revisionId,snapshot:h.snapshot,createdAt:h.createdAt})),historyLimited:historyCount>history.length,runtime:'学习端仍读取原始内容。编辑、审核及发布只写入 CMS 修订表。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function saveWorldEventDraft(db:PrismaClient,id:string,raw:unknown){
 if(!record(raw)||!Number.isSafeInteger(raw.expectedVersion)||Number(raw.expectedVersion)<1||Number(raw.expectedVersion)>1000000)throw new BadRequestException('需要有效的最新版本号');
 const expectedVersion=Number(raw.expectedVersion),content=parseWorldEventContent(raw.content);
 try{return await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "StoryWorldEvent" WHERE id=${id} FOR UPDATE`;
  const event=await sourceEvent(tx,id);
  if(content.after){
   const prior=await sourceEvent(tx,content.after.eventId);
   if(prior.characterId!==event.characterId||prior.chapter.level!==event.chapter.level)throw new BadRequestException('前置事件必须属于同一角色和等级');
   const priorContent=parseWorldEventContent(prior.content);
   if(content.after.choices.some(n=>n>=priorContent.choices.length))throw new BadRequestException('前置事件选项序号超出范围');
   if(prior.id===event.id)throw new BadRequestException('事件不能引用自身作为前置事件');
  }
  await ensureBaseline(tx,event);
  const latest=await tx.studioInteractiveAssetRevision.findFirst({where:{assetType:'world-event',assetId:id},orderBy:{version:'desc'}});
  if(!latest||latest.version!==expectedVersion)throw new ConflictException('世界事件版本已更新，请刷新');
  verifiedContent(latest);
  const version=latest.version+1,digest=interactiveContentDigest(content);
  const created=await tx.studioInteractiveAssetRevision.create({data:{id:interactiveRevisionId('world-event',id,version),assetType:'world-event',assetId:id,version,content:content as unknown as Prisma.InputJsonValue,digest,status:'draft'}});
  return {id:created.id,assetId:id,version,digest,status:created.status,createdAt:created.createdAt};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('世界事件版本已更新，请刷新');throw e}
}
export async function compareWorldEventVersions(db:PrismaClient,id:string,fromRaw:unknown,toRaw:unknown){
 const parse=(v:unknown)=>{if(typeof v!=='string'||!/^\d+$/.test(v)||Number(v)<1||Number(v)>1000000)throw new BadRequestException('版本号无效');return Number(v)};
 const from=parse(fromRaw),to=parse(toRaw);if(from===to)throw new BadRequestException('请选择两个不同版本');
 const rows=await db.studioInteractiveAssetRevision.findMany({where:{assetType:'world-event',assetId:id,version:{in:[from,to]}}});
 if(rows.length!==2)throw new NotFoundException('版本不存在');
 const a=rows.find(x=>x.version===from)!,b=rows.find(x=>x.version===to)!;
 const before=verifiedContent(a),after=verifiedContent(b),fields=[...new Set([...Object.keys(before),...Object.keys(after)])];
 const changes=fields.filter(field=>JSON.stringify((before as Record<string,unknown>)[field])!==JSON.stringify((after as Record<string,unknown>)[field])).map(field=>({field,before:(before as Record<string,unknown>)[field]??null,after:(after as Record<string,unknown>)[field]??null}));
 return {from:{version:a.version,digest:a.digest},to:{version:b.version,digest:b.digest},changed:changes.length>0,changes,before,after};
}
export async function restoreWorldEventVersion(db:PrismaClient,id:string,versionRaw:unknown,raw:unknown){
 const sourceVersion=typeof versionRaw==='string'&&/^\d+$/.test(versionRaw)?Number(versionRaw):NaN;
 if(!Number.isSafeInteger(sourceVersion)||sourceVersion<1||!record(raw)||!Number.isSafeInteger(raw.expectedVersion)||Number(raw.expectedVersion)<1||raw.confirmed!==true)throw new BadRequestException('恢复版本及确认信息无效');
 try{return await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "StoryWorldEvent" WHERE id=${id} FOR UPDATE`;
  await sourceEvent(tx,id);
  const [source,latest]=await Promise.all([
   tx.studioInteractiveAssetRevision.findUnique({where:{assetType_assetId_version:{assetType:'world-event',assetId:id,version:sourceVersion}}}),
   tx.studioInteractiveAssetRevision.findFirst({where:{assetType:'world-event',assetId:id},orderBy:{version:'desc'}})
  ]);
  if(!source||source.status!=='published')throw new NotFoundException('只能恢复已发布的历史版本');
  if(!latest||latest.version!==Number(raw.expectedVersion))throw new ConflictException('最新版本已变化，请刷新');
  const next=latest.version+1,content=verifiedContent(source),digest=interactiveContentDigest(content);
  const created=await tx.studioInteractiveAssetRevision.create({data:{id:interactiveRevisionId('world-event',id,next),assetType:'world-event',assetId:id,version:next,content:content as unknown as Prisma.InputJsonValue,digest,status:'draft',restoredFromVersion:sourceVersion}});
  return {id:created.id,assetId:id,version:next,digest,status:created.status,restoredFromVersion:sourceVersion};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('世界事件版本已更新，请刷新');throw e}
}
export async function publishWorldEventVersion(db:PrismaClient,id:string,versionRaw:unknown,raw:unknown){
 const version=typeof versionRaw==='string'&&/^\d+$/.test(versionRaw)?Number(versionRaw):NaN;
 if(!Number.isSafeInteger(version)||version<1||!record(raw)||raw.expectedVersion!==version||raw.confirmed!==true)throw new BadRequestException('发布版本及人工确认无效');
 try{return await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "StoryWorldEvent" WHERE id=${id} FOR UPDATE`;
  await sourceEvent(tx,id);
  const revision=await tx.studioInteractiveAssetRevision.findUnique({where:{assetType_assetId_version:{assetType:'world-event',assetId:id,version}}});
  if(!revision)throw new NotFoundException('世界事件版本不存在');
  verifiedContent(revision);
  if(revision.status==='published')return {id:revision.id,version,unchanged:true,status:'published'};
  const latest=await tx.studioInteractiveAssetRevision.findFirst({where:{assetType:'world-event',assetId:id},orderBy:{version:'desc'}});
  if(!latest||latest.version!==version||revision.status!=='approved')throw new ConflictException('只有最新且审核通过的版本可以发布');
  const review=await tx.studioContentReview.findUnique({where:{targetKey:key(id,version)}});
  if(review?.status!=='approved'||review.checks.length!==4)throw new ConflictException('发布前须完成四项人工审核');
  const published=await tx.studioInteractiveAssetRevision.update({where:{id:revision.id},data:{status:'published',publishedAt:new Date()}});
  return {id:published.id,version,unchanged:false,status:'published',publishedAt:published.publishedAt};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:20000})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('发布期间版本状态已变化，请刷新');throw e}
}
export function worldEventReviewKey(id:string,version:number){return key(id,version)}

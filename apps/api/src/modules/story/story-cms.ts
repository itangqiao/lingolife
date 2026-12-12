import {parseMediaMetadata,parseMediaBatch,parseMediaBackup} from '../studio/media/studio-media-metadata';
import {onceImageRequest,readImageRequest} from '../studio/media/studio-image-requests';
import {reserveBudget,studioBudgetStatus} from '../studio/media/studio-image-budget';
import {reviewStudioImage,visionStatus} from '../studio/media/studio-image-vision';
import {generateStudioImage,studioImageStatus,generatedImageMetadata} from '../studio/media/studio-image-generation';
import {safeIllustrationPath} from '../studio/reading/studio-reading-illustrations';
import {readingVisualPreflight,readVisualReviews,saveVisualReviews} from '../studio/media/studio-visual-review';
import {readSeriesCanonAudit} from '../studio/reading/studio-series-canon';
import {readStudioRoadmap} from '../studio/studio-roadmap';
import {readNextPlan} from '../studio/production/studio-next-plan';
import {readProductionEfficiency} from '../studio/production/studio-production-efficiency';
import {readStudioLibraryCoverage} from '../studio/catalog/studio-library-coverage';
import {readStudioTopicInsights} from '../studio/production/studio-topic-insights';
import {readReadingContribution} from '../studio/reading/studio-reading-contribution';
import {readReadingFeedback} from '../studio/reading/studio-reading-feedback';
import {auditStudioReading} from '../studio/reading/studio-reading-quality';
import {scanReadingDiscovery} from '../studio/reading/studio-reading-discovery';
import {readStudioTargetPool} from '../studio/production/studio-target-pool';
import {listBatchPlans,getBatchPlan,createBatchPlan,runBatchTask,recoverBatchTask} from '../studio/production/studio-batch';
import {lookupReviews,reviewHistory,saveReview,previewPriorityBatch,executePriorityBatch} from '../studio/studio-review';
import { BadRequestException, Body, CanActivate, ConflictException, Controller, ExecutionContext, ForbiddenException, Get, Injectable, NotFoundException, Param, Post, Query, UseGuards } from '@nestjs/common';
import { timingSafeEqual, createHash } from 'node:crypto';
import { reviewStudioCandidate, readingCandidateIssues } from '../studio/reading/studio-reading-candidate';
import { exerciseRevisions, saveExerciseRevision, publishExerciseRevision } from '../studio/interactive/studio-exercise';
import { parseSnapshotRequest, decodeStudioLibrary, assertSnapshotVersion } from '../studio/catalog/studio-library-snapshot';
import { Prisma } from '@prisma/client';
import { Database } from '../../infrastructure/database';
import { decodeRevision, revisionInclude } from './story-store';
import { importStoryBundle, validateBundle } from './story-import';
import { isPublishedLevel } from './story-seasons';
import { generateStoryChapter } from './story-generate';
import { rewriteStoryChapter } from './story-rewrite';
import { apiReply, codexReply } from '../immersion/chat';
import { parseStudioRequest, studioInstruction, validateStudioReply } from '../studio/studio-assistant';
import { dictionaryCatalog, reviewDictionarySense } from '../../shared/shared-lexicon';
import { auditVocabularyProfile } from '../vocabulary/words/vocabulary-profile';
import { auditLearnerDifficulty } from '../../shared/learner-difficulty';
import { storyText } from './story-content';
import { readCurriculumAudit } from './story-quality';
import { buildMediaCatalog, scanStoryMedia, verifyStoryMediaFile, safeMediaPath, mediaKind, parseReadingMediaCheck, checkReadingMediaFiles } from '../studio/media/studio-media';
import { trainingCatalog } from '../studio/studio-training';
import { studioInventory } from '../studio/catalog/studio-inventory';
import { catalogPage } from '../studio/catalog/studio-catalog-page';
import { studioSearch } from '../studio/catalog/studio-search';
import { studioQuality } from '../studio/studio-quality';
import { studioRelations } from '../studio/studio-relations';
import { productionSuggestions, adoptProductionTasks, listProductionTasks, changeProductionTask } from '../studio/production/studio-production';
import { attachStoryOutput } from '../studio/production/studio-production-output';
import { studioCoverage } from '../studio/studio-coverage';
import { studioUsage } from '../studio/studio-usage';
import { studioEfficiency } from '../studio/studio-efficiency';
import { studioHealth, healthDetail } from '../studio/studio-health';
import { governanceBanks, previewGovernance, executeGovernance, governanceHistory } from '../studio/studio-governance';
import { lifecycleCatalog, lifecycleDetail, transitionStoryReview, compareStoryVersions } from '../studio/studio-lifecycle';
import { previewRepairBatch, executeRepairBatch, repairBatchHistory } from '../studio/studio-repair-batch';
import { reviewQueue, repairReviewLabels } from './story-sense-audit';
import {interactiveAssetPage,interactiveAssetDetail} from '../studio/interactive/studio-interactive-assets';
import {listInteractiveAssetRevisions,readInteractiveAssetRevision} from '../studio/interactive/studio-interactive-revisions';
import {listWorldEventWorkspace,readWorldEventWorkspace,saveWorldEventDraft,compareWorldEventVersions,restoreWorldEventVersion,publishWorldEventVersion} from '../studio/interactive/studio-world-event-editor';
import {readIndependentLabCandidates,prepareIndependentLabCandidates} from '../studio/reading/studio-reading-lab-handoff';
import {previewIndependentLabBatch,importIndependentLabBatch,previewReadingLabImport,saveReadingLabDraft,readReadingLabDraft,listReadingLabDrafts,publishReadingLabDraft,markReadingLabDraftReviewed,listReadingLabSources,readReadingLabSource,readReadingLabDraftReview} from '../studio/reading/studio-reading-lab';

export function matchesCmsToken(expected:string|undefined,provided:unknown){
 if(!expected||expected.length<24||typeof provided!=='string')return false;
 const a=Buffer.from(expected),b=Buffer.from(provided);
 return a.length===b.length&&timingSafeEqual(a,b);
}
@Injectable()
export class StoryCmsGuard implements CanActivate{
 canActivate(context:ExecutionContext){
  const request=context.switchToHttp().getRequest<{headers:Record<string,unknown>}>();
  if(!matchesCmsToken(process.env.LINGO_CMS_TOKEN,request.headers['x-lingo-cms-token']))throw new ForbiddenException('内容管理未启用或访问密钥不正确');
  return true;
 }
}
const previewSelect={id:true,version:true,title:true,zh:true,words:true,createdAt:true,publishedAt:true,reviewWorkflow:{select:{state:true,version:true}}} satisfies Prisma.StoryRevisionSelect;
function bundleError(e:unknown):never{
 if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('内容发生并发修改，请重新载入再提交');
 if(e instanceof Error&&e.message.includes('已有更新版本'))throw new ConflictException(e.message);
 if(e instanceof Prisma.PrismaClientKnownRequestError)throw new BadRequestException('数据库未能保存内容，请检查迁移与关联记录');
 throw new BadRequestException(e instanceof Error?e.message:'内容格式错误');
}
@Controller('cms/story')
@UseGuards(StoryCmsGuard)
export class StoryCmsController{
 constructor(private readonly db:Database){}
 @Get() async catalog(){
  const [seasons,assets,chapters]=await this.db.$transaction([
   this.db.storySeason.findMany({orderBy:{level:'asc'},include:{volumes:{orderBy:{number:'asc'}}}}),
   this.db.storyAsset.findMany({orderBy:{key:'asc'}}),
   this.db.storyChapter.findMany({orderBy:[{level:'asc'},{chapterIndex:'asc'}],include:{revisions:{orderBy:{version:'desc'},select:previewSelect}}})
  ]);
  return {seasons:seasons.map(s=>({level:s.level,title:s.title,summary:s.summary,art:s.coverAssetKey,volumes:s.volumes.map(v=>({id:v.number,title:v.title}))})),assets,chapters:chapters.map(c=>({id:c.id,level:c.level,index:c.chapterIndex,volume:c.volumeNumber,latest:c.revisions[0]??null,published:c.revisions.find(r=>r.publishedAt!==null)??null,revisionCount:c.revisions.length}))};
 }
 @Get('content-catalog') async contentCatalog(){
  // Read only summaries; candidate text and answer keys stay out of the directory.
  const limit=100;
  const [reading,exercises,publishedExercises,batches]=await this.db.$transaction([
   this.db.studioReadingPublication.findMany({orderBy:[{createdAt:'desc'},{documentId:'desc'}],take:limit+1,select:{documentId:true,assetId:true,level:true,createdAt:true,document:{select:{name:true}}}}),
   this.db.studioExerciseRevision.findMany({distinct:['assetId'],orderBy:[{version:'desc'},{createdAt:'desc'},{id:'desc'}],take:limit+1,select:{id:true,assetId:true,version:true,title:true,level:true,createdAt:true,publishedAt:true}}),
   this.db.studioExerciseRevision.findMany({where:{publishedAt:{not:null}},distinct:['assetId'],orderBy:[{version:'desc'},{createdAt:'desc'},{id:'desc'}],take:limit+1,select:{id:true,assetId:true,version:true,title:true,level:true,createdAt:true,publishedAt:true}}),
   this.db.senseCurationBatch.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],take:limit+1,select:{id:true,bankId:true,bankName:true,created:true,submitted:true,createdAt:true,undoneAt:true}})
  ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  return {reading:reading.slice(0,limit),exercises:exercises.slice(0,limit),publishedExercises:publishedExercises.slice(0,limit),batches:batches.slice(0,limit),limited:[reading,exercises,publishedExercises,batches].some(rows=>rows.length>limit),limit};
 }
 @Get('content-catalog/page') catalogPage(@Query() query:Parameters<typeof catalogPage>[1]){return catalogPage(this.db,query)}
 @Get('content-inventory') inventory(){return studioInventory(this.db)}
 @Get('world-events/workspace') worldEventWorkspace(){return listWorldEventWorkspace(this.db)}
 @Get('world-events/:id/workspace') worldEventDetail(@Param('id') id:string){return readWorldEventWorkspace(this.db,id)}
 @Post('world-events/:id/drafts') saveWorldEvent(@Param('id') id:string,@Body() raw:unknown){return saveWorldEventDraft(this.db,id,raw)}
 @Get('world-events/:id/compare') compareWorldEvent(@Param('id') id:string,@Query('from') from:string,@Query('to') to:string){return compareWorldEventVersions(this.db,id,from,to)}
 @Post('world-events/:id/revisions/:version/publish') publishWorldEvent(@Param('id') id:string,@Param('version') version:string,@Body() raw:unknown){return publishWorldEventVersion(this.db,id,version,raw)}
 @Post('world-events/:id/revisions/:version/restore') restoreWorldEvent(@Param('id') id:string,@Param('version') version:string,@Body() raw:unknown){return restoreWorldEventVersion(this.db,id,version,raw)}
 @Get('interactive-assets') interactiveAssets(@Query() query:Record<string,unknown>){return interactiveAssetPage(this.db,query)}
 @Get('interactive-assets/:type/:id') interactiveAsset(@Param('type') type:string,@Param('id') id:string){return interactiveAssetDetail(this.db,type,id)}
 @Get('interactive-assets/:type/:id/revisions') interactiveAssetRevisions(@Param('type') type:string,@Param('id') id:string){return listInteractiveAssetRevisions(this.db,type,id)}
 @Get('interactive-assets/:type/:id/revisions/:version') interactiveAssetRevision(@Param('type') type:string,@Param('id') id:string,@Param('version') version:string){return readInteractiveAssetRevision(this.db,type,id,version)}
 @Get('content-catalog/exercise/:id') async catalogExercise(@Param('id') id:string){
  const row=await this.db.studioExerciseRevision.findUnique({where:{id}});
  if(!row)throw new NotFoundException('练习版本不存在');
  const latest=await this.db.studioExerciseRevision.findFirst({where:{assetId:row.assetId},orderBy:{version:'desc'},select:{id:true}});
  return {id:row.id,assetId:row.assetId,version:row.version,level:row.level,publishedAt:row.publishedAt,isLatest:latest?.id===row.id,candidate:row.candidate};
 }
 @Post('content-review/lookup') async lookupReview(@Body() raw:unknown){return lookupReviews(this.db,raw)}
 @Get('content-review/history') async readReviewHistory(@Query('key') key?:string,@Query('before') before?:string){return reviewHistory(this.db,key,before)}
 @Post('content-review/batch/preview') previewReviewBatch(@Body() raw:unknown){return previewPriorityBatch(this.db,raw)}
 @Post('content-review/batch/execute') executeReviewBatch(@Body() raw:unknown){return executePriorityBatch(this.db,raw)}
 @Post('content-review/save') async writeReview(@Body() raw:unknown){return saveReview(this.db,raw)}
 @Get('quality/senses') async qualitySenses(){return this.db.$transaction(tx=>reviewQueue(tx),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000})}
 @Post('quality/repair') async qualityRepair(@Body() raw:unknown){return repairReviewLabels(this.db,raw)}
 @Post('batch/repair/preview') previewBatch(@Body() raw:unknown){return previewRepairBatch(this.db,raw)}
 @Post('batch/repair/execute') executeBatch(@Body() raw:unknown){return executeRepairBatch(this.db,raw)}
 @Get('batch/repair/history') batchHistory(@Query('page') page?:string){return repairBatchHistory(this.db,page)}
 @Get('quality') async quality(){return readCurriculumAudit(this.db)}
 @Get('media') async media(){
  const [assets,seasons,revisions,readings,plans]=await this.db.$transaction([
   this.db.storyAsset.findMany({orderBy:{key:'asc'}}),
   this.db.storySeason.findMany({select:{level:true,title:true,coverAssetKey:true}}),
   this.db.storyRevision.findMany({orderBy:{id:'asc'},take:5001,select:{id:true,chapterId:true,version:true,title:true,publishedAt:true,payload:true,chapter:{select:{level:true}}}}),
   this.db.studioReadingPublication.findMany({orderBy:{documentId:'asc'},take:5001,select:{documentId:true,level:true,candidate:true,document:{select:{name:true}}}}),
   this.db.studioBatchPlan.findMany({where:{seriesCanon:{not:Prisma.DbNull}},orderBy:{id:'asc'},take:5001,select:{id:true,title:true,seriesCanon:true,tasks:{select:{level:true}}}})
  ]);
  const catalog=buildMediaCatalog(assets,seasons,revisions.slice(0,5000),await scanStoryMedia(),revisions.length<=5000,readings.slice(0,5000),readings.length<=5000,plans.slice(0,5000),plans.length<=5000);
  const metadata=await this.db.studioMediaMetadata.findMany({where:{path:{in:catalog.items.filter(r=>r.id.startsWith('file:')).map(r=>r.locator)}}});
  const byPath=new Map(metadata.map(m=>[m.path,m]));
  return {...catalog,items:catalog.items.map(r=>({...r,metadata:r.id.startsWith('file:')?byPath.get(r.locator):undefined}))};
 }
 @Post('media/metadata') async saveMediaMetadata(@Body() raw:unknown){
  let input:ReturnType<typeof parseMediaMetadata>;
  try{input=parseMediaMetadata(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'素材元数据无效')}
  const {path,tags,note,version}=input;
  if(!safeMediaPath(path)||!await verifyStoryMediaFile(path,mediaKind(path)))throw new BadRequestException('素材文件不可用');
  if(version===0){
   try{return await this.db.studioMediaMetadata.create({data:{path,tags,note}})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('素材标签已更新，请刷新');throw e}
  }
  const changed=await this.db.studioMediaMetadata.updateMany({where:{path,version},data:{tags,note,version:{increment:1}}});
  if(!changed.count)throw new ConflictException('素材标签已更新，请刷新');
  return {path,tags,note,version:version+1};
 }
 @Post('media/restore/preview') async previewMediaRestore(@Body() raw:unknown){
  let items:ReturnType<typeof parseMediaBackup>;
  try{items=parseMediaBackup(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'备份无效')}
  const existing=await this.db.studioMediaMetadata.findMany({where:{path:{in:items.map(i=>i.path)}}});
  const byPath=new Map(existing.map(r=>[r.path,r]));
  const rows=[];
  for(const item of items){
   const old=byPath.get(item.path);
   const available=safeMediaPath(item.path)&&await verifyStoryMediaFile(item.path,mediaKind(item.path));
   const status=!available?'unavailable':!old?'ready':JSON.stringify(old.tags)===JSON.stringify(item.tags)&&old.note===item.note?'identical':'conflict';
   rows.push({...item,status});
  }
  return {rows};
 }
 @Post('media/restore') async restoreMediaMetadata(@Body() raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('恢复请求无效');
  const request=raw as Record<string,unknown>;
  if(request.confirmed!==true)throw new BadRequestException('请确认恢复');
  const preview=await this.previewMediaRestore(request.backup);
  const items=preview.rows.filter(r=>r.status==='ready').map(({path,tags,note})=>({path,tags,note,version:0}));
  if(!items.length)throw new BadRequestException('没有可恢复的素材记录');
  return this.executeMediaOperation({label:'素材备份恢复',items});
 }
 @Get('media/operations') async mediaOperations(){
  return this.db.studioMediaOperation.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],take:20,include:{items:{orderBy:{path:'asc'}}}});
 }
 @Post('media/operations') async executeMediaOperation(@Body() raw:unknown){
  let input:ReturnType<typeof parseMediaBatch>;
  try{input=parseMediaBatch(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'批次无效')}
  for(const item of input.items)if(!safeMediaPath(item.path)||!await verifyStoryMediaFile(item.path,mediaKind(item.path)))throw new BadRequestException('素材文件不可用：'+item.path);
  try{return await this.db.$transaction(async tx=>{
   const operation=await tx.studioMediaOperation.create({data:{label:input.label}});
   for(const item of input.items){
    const {path,tags,note,version}=item;
    const before=await tx.studioMediaMetadata.findUnique({where:{path}});
    if((before?.version??0)!==version)throw new ConflictException('素材已更新：'+path);
    if(version===0)await tx.studioMediaMetadata.create({data:{path,tags,note}});
    else{const changed=await tx.studioMediaMetadata.updateMany({where:{path,version},data:{tags,note,version:{increment:1}}});if(!changed.count)throw new ConflictException('素材已更新：'+path)}
    await tx.studioMediaOperationItem.create({data:{operationId:operation.id,path,beforeTags:before?.tags??[],beforeNote:before?.note??'',beforeVersion:version,afterTags:tags,afterNote:note,afterVersion:version+1}});
   }
   return tx.studioMediaOperation.findUniqueOrThrow({where:{id:operation.id},include:{items:{orderBy:{path:'asc'}}}});
  })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('素材已更新，请刷新');throw e}
 }
 @Post('media/operations/:id/undo') async undoMediaOperation(@Param('id') id:string){
  return this.db.$transaction(async tx=>{
   const operation=await tx.studioMediaOperation.findUnique({where:{id},include:{items:{orderBy:{path:'asc'}}}});
   if(!operation)throw new NotFoundException('批次不存在');
   if(operation.undoneAt)throw new ConflictException('批次已撤销');
   const claimed=await tx.studioMediaOperation.updateMany({where:{id,undoneAt:null},data:{undoneAt:new Date()}});
   if(!claimed.count)throw new ConflictException('批次已撤销');
   const items=[];
   for(const row of operation.items){
    if(!safeMediaPath(row.path)||!await verifyStoryMediaFile(row.path,mediaKind(row.path)))throw new ConflictException('素材文件不可用：'+row.path);
    const changed=await tx.studioMediaMetadata.updateMany({where:{path:row.path,version:row.afterVersion,tags:{equals:row.afterTags},note:row.afterNote},data:{tags:row.beforeTags,note:row.beforeNote,version:{increment:1}}});
    if(!changed.count)throw new ConflictException('素材已发生后续修改：'+row.path);
    items.push({path:row.path,tags:row.beforeTags,note:row.beforeNote,version:row.afterVersion+1});
   }
   return {id,items};
  });
 }
 @Get('quality/overview') async qualityOverview(){return studioQuality(this.db)}
 @Get('relations') relations(@Query('q') q:unknown){return studioRelations(this.db,q)}
 @Get('coverage') coverage(){return studioCoverage(this.db)}
 @Get('usage') usage(@Query('window') window:unknown){return studioUsage(this.db,window)}
 @Get('efficiency') efficiency(@Query('window') window:unknown){return studioEfficiency(this.db,window)}
 @Get('health') health(){return studioHealth(this.db)}
 @Get('governance/banks') governanceBankList(){return governanceBanks(this.db)}
 @Post('governance/preview') governancePreview(@Body() raw:unknown){return previewGovernance(this.db,raw)}
 @Post('governance/execute') governanceExecute(@Body() raw:unknown){return executeGovernance(this.db,raw)}
 @Get('governance/history') governanceBatches(@Query('page') page:unknown){return governanceHistory(this.db,page)}
 @Get('health/:rule') healthRule(@Param('rule') rule:string,@Query('page') page:unknown){return healthDetail(this.db,rule,page)}
 @Get('production/suggestions') productionPlan(){return productionSuggestions(this.db)}
 @Post('production/adopt') adoptProduction(@Body() raw:unknown){return adoptProductionTasks(this.db,raw)}
 @Get('production/tasks') productionTasks(@Query('state') state:unknown,@Query('page') page:unknown){return listProductionTasks(this.db,state,page)}
 @Post('production/tasks/:id') updateProduction(@Param('id') id:string,@Body() raw:unknown){return changeProductionTask(this.db,id,raw)}
 @Post('production/tasks/:id/story-output') productionOutput(@Param('id') id:string,@Body() raw:unknown){return attachStoryOutput(this.db,id,raw)}
 @Get('lifecycle') lifecycle(){return lifecycleCatalog(this.db)}
 @Get('lifecycle/:id') lifecycleChapter(@Param('id') id:string){return lifecycleDetail(this.db,id)}
 @Post('lifecycle/:id/transition') lifecycleTransition(@Param('id') id:string,@Body() raw:unknown){return transitionStoryReview(this.db,id,raw)}
 @Get('lifecycle/:id/compare') lifecycleCompare(@Param('id') id:string,@Query('from') from:unknown,@Query('to') to:unknown){return compareStoryVersions(this.db,id,from,to)}
 @Get('training') training(){return trainingCatalog()}
 @Get('search') search(@Query() query:{q?:unknown;kind?:unknown}){return studioSearch(this.db,query)}
 @Get('dictionary') async dictionary(@Query() query:{q?:unknown;bankId?:unknown;status?:unknown;level?:unknown;profileLevel?:unknown;page?:unknown;lexemeKey?:unknown}){
  return dictionaryCatalog(this.db,query);
 }
 @Post('dictionary/sense') async reviewSense(@Body() raw:unknown){return reviewDictionarySense(this.db,raw)}
 @Get('chapter/:id') async detail(@Param('id') id:string,@Query('revision') revision?:string){
  const row=await this.db.storyChapter.findUnique({where:{id},include:{revisions:{orderBy:{version:'desc'},select:previewSelect}}});
  if(!row)throw new NotFoundException('章节不存在');
  const latest=row.revisions[0];
  if(!latest)throw new NotFoundException('章节尚无版本');
  const selected=await this.db.storyRevision.findFirst({where:{chapterId:id,id:revision||latest.id},include:revisionInclude});
  if(!selected)throw new NotFoundException('版本不存在');
  return {chapter:{...decodeRevision(selected),level:row.level,index:row.chapterIndex,volume:row.volumeNumber},selected:{id:selected.id,version:selected.version,publishedAt:selected.publishedAt,reviewState:row.revisions.find(r=>r.id===selected.id)?.reviewWorkflow?.state??null},latestId:latest.id,revisions:row.revisions};
 }
 @Get('library/revisions') async libraryRevisions(@Query('before') rawBefore?:string){
  const before=rawBefore===undefined?undefined:Number(rawBefore);
  if(before!==undefined&&(!Number.isSafeInteger(before)||before<1||before>2147483647))throw new BadRequestException('版本游标无效');
  const select={version:true,checksum:true,createdAt:true} as const;
  const [latest,rows]=await this.db.$transaction([
   this.db.studioLibraryRevision.findFirst({orderBy:{version:'desc'},select}),
   this.db.studioLibraryRevision.findMany({where:before===undefined?{}:{version:{lt:before}},orderBy:{version:'desc'},take:31,select})
  ]);
  return {latestVersion:latest?.version??0,items:rows.slice(0,30),nextBefore:rows.length>30?rows[29].version:null};
 }
 @Get('library/revisions/:version') async libraryRevision(@Param('version') raw:string){
  const version=Number(raw);
  if(!Number.isSafeInteger(version)||version<1||version>2147483647)throw new BadRequestException('版本号无效');
  const row=await this.db.studioLibraryRevision.findUnique({where:{version}});
  if(!row)throw new NotFoundException('资料库版本不存在');
  if(createHash('sha256').update(row.payload).digest('hex')!==row.checksum)throw new ConflictException('资料库快照校验失败');
  return {version:row.version,createdAt:row.createdAt,checksum:row.checksum,library:decodeStudioLibrary(row.payload)};
 }
 @Post('library/revisions') async saveLibraryRevision(@Body() raw:unknown){
  let input;try{input=parseSnapshotRequest(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'快照格式无效')}
  const checksum=createHash('sha256').update(input.payload).digest('hex');
  try{
   return await this.db.$transaction(async tx=>{
    const latest=await tx.studioLibraryRevision.findFirst({orderBy:{version:'desc'},select:{version:true,checksum:true,createdAt:true}});
    try{assertSnapshotVersion(input.expectedVersion,latest?.version??0)}catch(e){throw new ConflictException(e instanceof Error?e.message:'版本冲突')}
    if(latest?.checksum===checksum)return {...latest,unchanged:true};
    const created=await tx.studioLibraryRevision.create({data:{version:input.expectedVersion+1,payload:input.payload,checksum},select:{version:true,checksum:true,createdAt:true}});
    return {...created,unchanged:false};
   },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('数据库资料库版本已变化，请重新读取并合并');throw e}
 }
 private readingInput(raw:unknown,requirePublishable=true){
  if(!raw||typeof raw!=='object')throw new BadRequestException('阅读候选格式无效');
  const input=raw as {assetId?:unknown;raw?:unknown;level?:unknown;confirmed?:unknown};
  if(typeof input.assetId!=='string'||!input.assetId.trim()||input.assetId.length>100||typeof input.raw!=='string'||!['A1','A2','B1','B2','C1','C2'].includes(String(input.level)))throw new BadRequestException('阅读候选参数无效');
  const level=input.level as 'A1'|'A2'|'B1'|'B2'|'C1'|'C2';
  const result=reviewStudioCandidate(input.raw,'reading',level);
  if(!result.candidate)throw new BadRequestException(result.issues);
  const issues=readingCandidateIssues(result.candidate);
  if(requirePublishable&&issues.length)throw new BadRequestException(issues);
  return {assetId:input.assetId,candidate:result.candidate,level,confirmed:input.confirmed===true};
 }
 @Get('reading/lab/sources') async readingLabSources(){return listReadingLabSources(this.db)}
 @Get('reading/lab/sources/:id') async readingLabSource(@Param('id') id:string){return readReadingLabSource(this.db,id)}
 @Post('reading/lab/independent-import/candidates') async independentReadingCandidates(@Body() raw:unknown){return readIndependentLabCandidates(this.db,raw)}
 @Post('reading/lab/independent-import/prepare') async prepareIndependentReadingCandidates(@Body() raw:unknown){return prepareIndependentLabCandidates(this.db,raw)}
 @Post('reading/lab/independent-import/preview') async previewIndependentReadingBatch(@Body() raw:unknown){return previewIndependentLabBatch(this.db,raw)}
 @Post('reading/lab/independent-import/commit') async importIndependentReadingBatch(@Body() raw:unknown){return importIndependentLabBatch(this.db,raw)}
 @Post('reading/lab/import-preview') async readingLabImportPreview(@Body() raw:unknown){return previewReadingLabImport(this.db,raw)}
 @Get('reading/lab/drafts') async readingLabDrafts(){return listReadingLabDrafts(this.db)}
 @Post('reading/lab/drafts') async saveReadingLabDraft(@Body() raw:unknown){return saveReadingLabDraft(this.db,raw)}
 @Get('reading/lab/drafts/:id') async readingLabDraft(@Param('id') id:string){return readReadingLabDraft(this.db,id)}
 @Get('reading/lab/drafts/:id/review') async readingLabDraftReview(@Param('id') id:string){return readReadingLabDraftReview(this.db,id)}
 @Post('reading/lab/drafts/:id/review') async reviewReadingLabDraft(@Param('id') id:string,@Body() raw:unknown){
  const input=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
  const saved=await saveReview(this.db,{...input,key:'reading:'+id});
  if((input.review as {status?:unknown}|undefined)?.status==='approved'){
   return {...saved,contentApproval:await markReadingLabDraftReviewed(this.db,id,Number(input.expectedDraftVersion))};
  }
  return saved;
 }
 @Post('reading/lab/drafts/:id/publish') async publishReadingLabDraft(@Param('id') id:string,@Body() raw:unknown){return publishReadingLabDraft(this.db,id,raw)}
 @Get('reading/library-coverage') async readingLibraryCoverage(@Query('bankId') bankId:string,@Query('level') level:string){return readStudioLibraryCoverage(this.db,bankId,level)}
 @Get('reading/topics') async readingTopics(@Query('level') level:string){return readStudioTopicInsights(this.db,level)}
 @Get('reading/contribution') async readingContribution(@Query('level') level:string){return readReadingContribution(this.db,level)}
 @Get('reading/feedback') async readingFeedback(@Query('level') level:string){return readReadingFeedback(this.db,level)}
 @Post('reading/discovery') async discoverReading(@Body() raw:unknown){return scanReadingDiscovery(this.db,raw)}
 @Post('reading/audit') async auditReading(@Body() raw:unknown){
  const {candidate}=this.readingInput(raw,false);
  return auditStudioReading(this.db,candidate);
 }
 @Post('reading/visual-preflight') async visualPreflight(@Body() raw:unknown){const {assetId,candidate,level}=this.readingInput(raw);return readingVisualPreflight(this.db,assetId,level,candidate)}
 @Get('reading/image-budget') async imageBudget(){return studioBudgetStatus()}
 @Get('reading/image-vision/status') imageVisionStatus(){return visionStatus()}
 @Post('reading/image-vision') async reviewReadingImage(@Body() raw:unknown){return reviewStudioImage(raw,undefined,undefined,undefined,()=>reserveBudget('vision'))}
 @Get('reading/image-generation/status') imageGenerationStatus(){return studioImageStatus()}
 @Get('reading/image-generation/requests/:id') async imageRequest(@Param('id') id:string){return readImageRequest(id)}
 @Post('reading/image-generation') async generateReadingImage(@Body() raw:unknown){
  const input=raw as {requestId?:unknown}|null;
  return onceImageRequest(input?.requestId,raw,async()=>{
  const result=await generateStudioImage(raw,undefined,undefined,undefined,()=>reserveBudget('image'));
  try{await this.db.studioMediaMetadata.create({data:generatedImageMetadata(raw,result)});return {...result,metadataSaved:true}}
  catch{return {...result,metadataSaved:false}}
  });
 }
 @Post('reading/media-check') async checkReadingMedia(@Body() raw:unknown){
  let paths:string[];try{paths=parseReadingMediaCheck(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'素材路径无效')}
  return checkReadingMediaFiles(paths);
 }
 @Get('reading/media-options') async readingMediaOptions(){const scan=await scanStoryMedia();const images=scan.files.filter(f=>f.kind==='image'&&safeIllustrationPath(f.path)).sort((a,b)=>a.path.localeCompare(b.path));const visible=images.slice(0,1000);const metadata=await this.db.studioMediaMetadata.findMany({where:{path:{in:visible.map(i=>i.path)}},select:{path:true,tags:true,note:true}});const byPath=new Map(metadata.map(m=>[m.path,m]));return {items:visible.map(i=>({...i,tags:byPath.get(i.path)?.tags??[],note:byPath.get(i.path)?.note??''})),limited:!scan.complete||images.length>1000,notice:scan.notice}}
 @Post('reading/publish') async publishReading(@Body() raw:unknown){
  const {assetId,candidate,level,confirmed}=this.readingInput(raw);
  if(!confirmed)throw new BadRequestException('需要人工确认阅读内容与答案');
  const digest=createHash('sha256').update(JSON.stringify(candidate)).digest('hex');
  const where={assetId_digest:{assetId,digest}};
  const existing=await this.db.studioReadingPublication.findUnique({where});
  if(existing)return {documentId:existing.documentId,unchanged:true};
  if(candidate.illustrations?.length){
   const verified=await Promise.all(candidate.illustrations.map(async i=>({src:i.src,ok:safeIllustrationPath(i.src)&&await verifyStoryMediaFile(i.src,'image')})));
   const missing=verified.filter(i=>!i.ok);
   if(missing.length)throw new BadRequestException(['配图文件无法安全确认，请检查本地素材目录与权限：',...missing.map(i=>i.src)]);
  }
  try{
   return await this.db.$transaction(async tx=>{
    const document=await tx.readingDocument.create({data:{name:candidate.title,text:candidate.paragraphs!.join('\n\n')}});
    await tx.studioReadingPublication.create({data:{documentId:document.id,assetId,digest,level,candidate:JSON.parse(JSON.stringify(candidate)) as Prisma.InputJsonValue}});
    return {documentId:document.id,unchanged:false};
   });
  }catch(e){
   if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002'){const row=await this.db.studioReadingPublication.findUnique({where});if(row)return {documentId:row.documentId,unchanged:true}}
   throw e;
  }
 }
 @Get('exercise/:assetId/revisions') async exerciseRevisions(@Param('assetId') assetId:string){return exerciseRevisions(this.db,assetId)}
 @Post('exercise/revisions') async saveExercise(@Body() raw:unknown){return saveExerciseRevision(this.db,raw)}
 @Post('exercise/:assetId/publish') async publishExercise(@Param('assetId') assetId:string,@Body() raw:unknown){return publishExerciseRevision(this.db,assetId,raw)}
 @Get('reading/roadmap') async readingRoadmap(@Query('bankId') bankId:string,@Query('cap') cap:string,@Query('weekly') weekly:string){return readStudioRoadmap(this.db,bankId,cap,weekly)}
 @Get('reading/next-plan') async nextPlan(@Query('bankId') bankId:string,@Query('level') level:string,@Query('provider') provider:string,@Query('cap') cap:string,@Query('requested') requested:string){return readNextPlan(this.db,bankId,level,provider,cap,requested)}
 @Get('reading/production-efficiency') async productionEfficiency(){return readProductionEfficiency(this.db)}
 @Get('batch-plans') async batchPlans(){return listBatchPlans(this.db)}
 @Get('batch-plans/:id/visual-reviews') async visualReviews(@Param('id') id:string){return readVisualReviews(this.db,id)}
 @Post('batch-plans/:id/visual-reviews/preview') async previewVisualReviews(@Param('id') id:string,@Body() raw:unknown){return readVisualReviews(this.db,id,(raw as {snapshots?:unknown}|null)?.snapshots)}
 @Post('batch-plans/:id/visual-reviews') async saveVisualReview(@Param('id') id:string,@Body() raw:unknown){return saveVisualReviews(this.db,id,raw)}
 @Get('batch-plans/:id/series-audit') async seriesAudit(@Param('id') id:string){return readSeriesCanonAudit(this.db,id)}
 @Get('batch-plans/:id') async batchPlan(@Param('id') id:string){return getBatchPlan(this.db,id)}
 @Post('batch-plans') async createPlan(@Body() raw:unknown){return createBatchPlan(this.db,raw)}
 @Post('batch-tasks/:id/run') async runTask(@Param('id') id:string,@Body() raw:unknown){return runBatchTask(this.db,id,raw)}
 @Post('batch-tasks/:id/recover') async recoverTask(@Param('id') id:string,@Body() raw:unknown){return recoverBatchTask(this.db,id,raw)}
 @Post('target-pool') async targetPool(@Body() raw:unknown){return readStudioTargetPool(this.db,raw)}
 @Post('assistant') async assistant(@Body() raw:unknown){
  let input;try{input=parseStudioRequest(raw)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'创作请求无效')}
  const instruction=studioInstruction(input);
  const reply=input.provider==='codex'?await codexReply(input.messages,undefined,instruction):await apiReply(input.messages,undefined,undefined,instruction);
  try{return {reply:validateStudioReply(reply),mode:input.mode,level:input.level}}catch(e){throw new BadRequestException(e instanceof Error?e.message:'候选内容无效')}
 }
 @Post('generate') async generate(@Body() raw:unknown){return generateStoryChapter(this.db,raw)}
 @Post('rewrite') async rewrite(@Body() raw:unknown){return rewriteStoryChapter(this.db,raw)}
 @Post('validate') async validate(@Body() raw:unknown){
  try{const b=validateBundle(raw);return {valid:true,chapters:b.chapters.length,targets:b.chapters.reduce((n,c)=>n+c.targets.length,0),profile:b.chapters.length===1?await auditVocabularyProfile(this.db,storyText(b.chapters[0]),b.chapters[0].level):null,learner:b.chapters.length===1?await auditLearnerDifficulty(this.db,storyText(b.chapters[0])):null,notice:'结构与目标词检查通过；保存及发布时还会检查数据库关联、并发与前章依赖。'};}catch(e){return bundleError(e)}
 }
 @Post('save') async save(@Body() raw:unknown){return this.importDraft(raw,false)}
 @Post('import/preview') async previewImport(@Body() raw:unknown){return this.importDraft(raw,true)}
 private async importDraft(raw:unknown,preview:boolean){
  // Reject malformed input before reading it. Every edited chapter must carry an expected latest ID.
  try{
   if(!raw||typeof raw!=='object')throw Error('请求格式错误');
   const input=raw as {bundle?:unknown;expectedLatest?:unknown};
   const bundle=validateBundle(input.bundle);
   if(!input.expectedLatest||typeof input.expectedLatest!=='object'||Array.isArray(input.expectedLatest))throw Error('需要原版本标识');
   const expected=input.expectedLatest as Record<string,unknown>;
   for(const c of bundle.chapters)if(!Object.prototype.hasOwnProperty.call(expected,c.id)||(expected[c.id]!==null&&typeof expected[c.id]!=='string'))throw Error(c.id+' 缺少有效原版本标识');
   return {results:await importStoryBundle(this.db,bundle,false,expected as Record<string,string|null>,{preview})};
  }catch(e){return bundleError(e)}
 }
 @Post('chapter/:id/publish') async publish(@Param('id') id:string,@Body() raw:unknown){
  if(!raw||typeof raw!=='object'||typeof (raw as {revisionId?:unknown}).revisionId!=='string')throw new BadRequestException('需要待发布版本 ID');
  const revisionId=(raw as {revisionId:string}).revisionId;
  const identity=await this.db.storyChapter.findUnique({where:{id}});
  if(!identity||!isPublishedLevel(identity.level))throw new NotFoundException('章节不存在');
  const row=await this.db.storyRevision.findFirst({where:{chapterId:id},orderBy:{version:'desc'},include:revisionInclude});
  if(!row||row.id!==revisionId)throw new ConflictException('仅允许发布当前最新版本，请重新载入');
  if(row.publishedAt)return {results:[{id,version:row.version,action:'unchanged'}]};
  const chapter={...decodeRevision(row),level:identity.level,index:identity.chapterIndex,volume:identity.volumeNumber};
  try{return {results:await importStoryBundle(this.db,{format:1,seasons:[],assets:[],chapters:[chapter]},true,{[id]:revisionId})};}catch(e){return bundleError(e)}
 }
}

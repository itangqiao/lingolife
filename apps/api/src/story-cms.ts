import { BadRequestException, Body, CanActivate, ConflictException, Controller, ExecutionContext, ForbiddenException, Get, Injectable, NotFoundException, Param, Post, Query, UseGuards } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { Database } from './routes';
import { decodeRevision, revisionInclude } from './story-store';
import { importStoryBundle, validateBundle } from './story-import';
import { isPublishedLevel } from './story-seasons';
import { generateStoryChapter } from './story-generate';
import { rewriteStoryChapter } from './story-rewrite';
import { apiReply, codexReply } from './chat';
import { parseStudioRequest, studioInstruction, validateStudioReply } from './studio-assistant';
import { dictionaryCatalog, reviewDictionarySense } from './shared-lexicon';
import { auditVocabularyProfile } from './vocabulary-profile';
import { auditLearnerDifficulty } from './learner-difficulty';
import { storyText } from './story-content';
import { readCurriculumAudit } from './story-quality';
import { trainingCatalog } from './studio-training';
import { studioSearch } from './studio-search';
import { studioQuality } from './studio-quality';
import { studioRelations } from './studio-relations';
import { productionSuggestions, adoptProductionTasks, listProductionTasks, changeProductionTask } from './studio-production';
import { attachStoryOutput } from './studio-production-output';
import { studioCoverage } from './studio-coverage';
import { studioUsage } from './studio-usage';
import { studioEfficiency } from './studio-efficiency';
import { studioHealth, healthDetail } from './studio-health';
import { governanceBanks, previewGovernance, executeGovernance, governanceHistory } from './studio-governance';
import { lifecycleCatalog, lifecycleDetail, transitionStoryReview, compareStoryVersions } from './studio-lifecycle';
import { previewRepairBatch, executeRepairBatch, repairBatchHistory } from './studio-repair-batch';
import { reviewQueue, repairReviewLabels } from './story-sense-audit';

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
 @Get('quality/senses') async qualitySenses(){return this.db.$transaction(tx=>reviewQueue(tx),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:20000})}
 @Post('quality/repair') async qualityRepair(@Body() raw:unknown){return repairReviewLabels(this.db,raw)}
 @Post('batch/repair/preview') previewBatch(@Body() raw:unknown){return previewRepairBatch(this.db,raw)}
 @Post('batch/repair/execute') executeBatch(@Body() raw:unknown){return executeRepairBatch(this.db,raw)}
 @Get('batch/repair/history') batchHistory(@Query('page') page?:string){return repairBatchHistory(this.db,page)}
 @Get('quality') async quality(){return readCurriculumAudit(this.db)}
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
 @Post('save') async save(@Body() raw:unknown){
  // Reject malformed input before reading it. Every edited chapter must carry an expected latest ID.
  try{
   if(!raw||typeof raw!=='object')throw Error('请求格式错误');
   const input=raw as {bundle?:unknown;expectedLatest?:unknown};
   const bundle=validateBundle(input.bundle);
   if(!input.expectedLatest||typeof input.expectedLatest!=='object'||Array.isArray(input.expectedLatest))throw Error('需要原版本标识');
   const expected=input.expectedLatest as Record<string,unknown>;
   for(const c of bundle.chapters)if(!Object.prototype.hasOwnProperty.call(expected,c.id)||(expected[c.id]!==null&&typeof expected[c.id]!=='string'))throw Error(c.id+' 缺少有效原版本标识');
   return {results:await importStoryBundle(this.db,bundle,false,expected as Record<string,string|null>)};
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

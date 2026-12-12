import { BadRequestException, Body, Controller, Get, Headers, Param, Post, Query, ForbiddenException } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min, IsOptional, IsArray, ArrayMaxSize, IsBoolean } from 'class-validator';
import { Prisma } from '@prisma/client';
import { Database } from '../../infrastructure/database';
import { storyText, wordCount, recallText } from './story-content';
import { levelRules, isPublishedLevel } from './story-seasons';
import { isTopicLevel } from '../immersion/topic-vocabulary-content';
import { encounterId, matchVocabulary } from '../../shared/recurrence';
import { learnerDifficulty } from '../../shared/learner-difficulty';
import { readAdaptivePlan, persistTargetFeedback } from './story-adaptive';
import { readSenseProgress, sensePriority, senseReviewQueue, summarizeSense } from '../vocabulary/senses/sense-progress';
import { senseDueQueue, rateSense } from '../vocabulary/senses/sense-srs';
import { usageQueue, submitUsage } from '../vocabulary/senses/sense-usage';
import { roleCatalog, createRoleSession, getRoleSession, sendRoleTurn, finishRoleSession } from './story-role';
import { getStoryWorld, chooseWorldEvent, advanceWorldDay } from './story-world';
import { doStoryLifeAction } from './story-life';
import { readMissions, claimMission } from './story-missions';
import { readStoryDashboard } from './story-dashboard';
import { listeningCatalog, getListeningLesson, submitListening } from './story-listening';
import { topicCatalog, topicLesson, submitTopic, topicPaths } from '../immersion/topic-vocabulary';
import {readGrammar,submitGrammar} from '../practice/spiral-grammar-evidence';
import { readCoreGrowth } from '../core/core-vocabulary-growth';
import { readCoreCoverage } from '../core/core-coverage';
import {learningDiagnostics} from '../progress/learning-diagnostics';
import { transferCatalog, submitTransfer } from '../core/core-transfer';
import { relationNodes } from '../core/core-relations';
import { readCoreReadingPlan } from '../reading/plans/adaptive-reading-plan';
import { captureReadingWord, readingCaptureList } from '../reading/materials/core-reading-capture';
import { readReadingRecurrence } from '../reading/reading-capture-recurrence';
import { listCoreReading, recordCoreReading } from '../reading/materials/core-reading-signals';
import { lexicalEvidence, textAudit } from './story-difficulty';
import { normalizeStoryTerm } from './story-forms';

import { chapterIdentity, publishedRevision, previousOpening, resolveSceneAssets, storyBoard } from './story-store';

class CoreTransferDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(200) questionId!:string;
 @IsInt() @Min(0) @Max(2) selected!:number;
}
class CoreReadingCaptureDto {
 @IsString() @MaxLength(200) surface!:string;
 @IsInt() @Min(1) @Max(100) paragraph!:number;
 @IsString() @MaxLength(2000) meaning!:string;
}
class CoreReadingSignalDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) itemId!:string;
 @IsString() @MaxLength(20) contextId!:string;
 @IsIn(['lookup','understood']) kind!:string;
}
class CompleteDto {
 @IsString() @MaxLength(200) revisionId!:string;
 @IsUUID() id!:string;
 @IsInt() @Min(0) @Max(1) choice!:number;
 @IsInt() @Min(0) @Max(2) answerIndex!:number;
 @IsString() @MaxLength(2000) answer!:string;
 @IsIn(['easy','right','hard']) difficulty!:string;
}
class StoryEncounterDto {
 @IsOptional() @IsString() @MaxLength(200) revisionId?:string;
 @IsString() @MaxLength(200) target!:string;
 @IsIn(['story_lookup','story_understood','story_recall_known','story_recall_missed']) kind!:string;
}

class SenseRatingDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(10000) senseId!:string;
 @IsInt() @Min(0) version!:number;
 @IsInt() @Min(1) @Max(4) rating!:number;
}

class SenseUsageDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(10000) senseId!:string;
 @IsString() @MaxLength(200) revisionId!:string;
 @IsIn(['choice','expression']) kind!:'choice'|'expression';
 @IsString() @MaxLength(2000) answer!:string;
 @IsOptional() @IsIn(['independent','assisted','uncertain']) selfAssessment?:string;
}

class RoleCreateDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(200) scenarioId!:string;
 @IsIn(['codex','api']) provider!:'codex'|'api';
 @IsOptional() @IsBoolean() remember?:boolean;
 @IsOptional() @IsString() @MaxLength(100) targetSenseId?:string;
}
class RoleTurnDto {
 @IsUUID() id!:string;
 @IsInt() @Min(0) version!:number;
 @IsString() @MaxLength(1500) content!:string;
}
class RoleFinishDto {
 @IsUUID() id!:string;
 @IsInt() @Min(0) version!:number;
 @IsArray() @ArrayMaxSize(3) @IsInt({each:true}) goals!:number[];
 @IsString() @MaxLength(1000) reflection!:string;
 @IsBoolean() aiReview!:boolean;
}
function roleOrigin(origin?:string){if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new ForbiddenException('不允许此来源访问角色对话')}

class WorldChoiceDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(200) eventId!:string;
 @IsInt() @Min(0) @Max(2) choice!:number;
 @IsInt() @Min(0) version!:number;
}
class LifeActionDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(200) activityId!:string;
 @IsInt() @Min(0) version!:number;
}
class WorldDayDto { @IsInt() @Min(0) version!:number; }

class MissionClaimDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) missionId!:string;
 @IsString() @MaxLength(100) period!:string;
}
class SpiralGrammarDto {
 @IsUUID() id!:string;
 @IsInt() @Min(0) @Max(19) question!:number;
 @IsInt() @Min(0) @Max(2) selected!:number;
}
class TopicVocabularyDto {
 @IsUUID() id!:string;
 @IsArray() @ArrayMaxSize(20) @IsInt({each:true}) answers!:number[];
 @IsOptional() @IsArray() @ArrayMaxSize(8) @IsInt({each:true}) @Min(0,{each:true}) @Max(2,{each:true}) analysisAnswers?:number[];
 @IsString() @MaxLength(2000) expression!:string;
 @IsIn(['independent','assisted','uncertain']) selfAssessment!:string;
}
class ListeningDto {
 @IsUUID() id!:string;
 @IsArray() @ArrayMaxSize(10) @IsInt({each:true}) answers!:number[];
}
@Controller('story')
export class StoryController{
 constructor(private readonly db:Database){}
 @Get() async list(@Query('level') requested='A2'){
  if(!isPublishedLevel(requested))throw new BadRequestException('该等级尚未发布');
  return {...await storyBoard(this.db,requested),adaptive:(await readAdaptivePlan(this.db,requested)).plan};
 }
 @Get('senses') async senses(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return senseReviewQueue(this.db,level);
 }
 @Get('sense-review') async reviewQueue(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return senseDueQueue(this.db,level);
 }
 @Post('sense-review') async reviewSense(@Query('level') level:string,@Body() dto:SenseRatingDto){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return rateSense(this.db,level,dto);
 }
 @Get('sense-usage') async usage(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return usageQueue(this.db,level);
 }
 @Post('sense-usage') async practiceUsage(@Query('level') level:string,@Body() dto:SenseUsageDto){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return submitUsage(this.db,level,dto);
 }
 @Get('role') async roles(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return roleCatalog(this.db,level);
 }
 @Post('role') async newRole(@Query('level') level:string,@Body() dto:RoleCreateDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return createRoleSession(this.db,level,dto);
 }
 @Get('role/:id') async role(@Param('id') id:string){return getRoleSession(this.db,id)}
 @Post('role/:id/turn') async roleTurn(@Param('id') id:string,@Body() dto:RoleTurnDto,@Headers('origin') origin?:string){roleOrigin(origin);return sendRoleTurn(this.db,id,dto)}
 @Post('role/:id/finish') async roleFinish(@Param('id') id:string,@Body() dto:RoleFinishDto,@Headers('origin') origin?:string){roleOrigin(origin);return finishRoleSession(this.db,id,dto)}
 @Get('world') async world(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return getStoryWorld(this.db,level);
 }
 @Post('world/choice') async worldChoice(@Query('level') level:string,@Body() dto:WorldChoiceDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return chooseWorldEvent(this.db,level,dto);
 }
 @Post('world/activity') async worldActivity(@Query('level') level:string,@Body() dto:LifeActionDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  await doStoryLifeAction(this.db,level,dto);return getStoryWorld(this.db,level);
 }
 @Post('world/day') async worldDay(@Query('level') level:string,@Body() dto:WorldDayDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return advanceWorldDay(this.db,level,dto.version);
 }
 @Get('missions') async missions(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return this.db.$transaction(tx=>readMissions(tx,level),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 }
 @Post('missions/claim') async missionClaim(@Query('level') level:string,@Body() dto:MissionClaimDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return claimMission(this.db,level,dto);
 }
 @Get('dashboard') async dashboard(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return readStoryDashboard(this.db,level);
 }
 @Get('topics') async topics(@Query('level') level='A2'){
  if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');
  return topicCatalog(this.db,level);
 }
 @Get('topics/paths') async paths(){return topicPaths(this.db)}
 @Get('topics/reading-plan') async readingPlan(@Query('level') level='A2'){if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return readCoreReadingPlan(this.db,level)}
 @Get('topics/diagnostics') async topicDiagnostics(@Query('level') level='A2'){if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');return learningDiagnostics(this.db,level)}
 @Get('topics/coverage') async coreCoverage(){return readCoreCoverage(this.db)}
 @Get('topics/growth') async topicGrowth(){return readCoreGrowth(this.db)}
 @Get('topics/relations') async relations(@Query('level') level='A2'){if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return {nodes:relationNodes.filter(n=>n.level===level),notice:'关联词为原创编辑学习内容；来源标签仅对应核心词头。'}}
 @Get('topics/relations/practice') async relationPractice(@Query('level') level='A2'){if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return transferCatalog(this.db,level,'relations')}
 @Post('topics/relations/practice') async relationSubmit(@Query('level') level:string,@Body() dto:CoreTransferDto,@Headers('origin') origin?:string){roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return submitTransfer(this.db,level,dto,'relations')}
 @Get('topics/transfer') async transfer(@Query('level') level='A2'){if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return transferCatalog(this.db,level)}
 @Post('topics/transfer') async transferSubmit(@Query('level') level:string,@Body() dto:CoreTransferDto,@Headers('origin') origin?:string){roleOrigin(origin);if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');return submitTransfer(this.db,level,dto)}
 @Get('topics/recurrence') async readingRecurrence(@Query('level') level='A2'){if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');return readReadingRecurrence(this.db,level)}
 @Get('topics/captures') async captures(@Query('level') level='A2',@Query('unitId') unitId?:string){if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');return readingCaptureList(this.db,level,unitId)}
 @Post('topics/:id/capture') async capture(@Query('level') level:string,@Param('id') id:string,@Body() dto:CoreReadingCaptureDto,@Headers('origin') origin?:string){roleOrigin(origin);if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');return captureReadingWord(this.db,id,level,dto)}
 @Get('topics/:id/reading') async coreReading(@Query('level') level:string,@Param('id') id:string){return listCoreReading(this.db,id,level)}
 @Post('topics/:id/reading') async coreReadingSignal(@Query('level') level:string,@Param('id') id:string,@Body() dto:CoreReadingSignalDto,@Headers('origin') origin?:string){roleOrigin(origin);return recordCoreReading(this.db,id,level,dto)}
 @Get('topics/:id/grammar') async grammar(@Query('level') level:string,@Param('id') id:string){return readGrammar(this.db,id,level)}
 @Post('topics/:id/grammar') async grammarSubmit(@Query('level') level:string,@Param('id') id:string,@Body() dto:SpiralGrammarDto,@Headers('origin') origin?:string){roleOrigin(origin);return submitGrammar(this.db,id,level,dto)}
 @Get('topics/:id') async topic(@Query('level') level:string,@Param('id') id:string){
  if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');
  return topicLesson(level,id);
 }
 @Post('topics/:id') async topicSubmit(@Query('level') level:string,@Param('id') id:string,@Body() dto:TopicVocabularyDto,@Headers('origin') origin?:string){
  roleOrigin(origin);if(!isTopicLevel(level))throw new BadRequestException('该等级尚未发布');
  return submitTopic(this.db,level,id,dto);
 }
 @Get('listening') async listening(@Query('level') level='A2'){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return listeningCatalog(this.db,level);
 }
 @Get('listening/:id') async listeningLesson(@Query('level') level:string,@Param('id') id:string){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return getListeningLesson(this.db,level,id);
 }
 @Post('listening/:id') async listeningSubmit(@Query('level') level:string,@Param('id') id:string,@Body() dto:ListeningDto){
  if(!isPublishedLevel(level))throw new BadRequestException('该等级尚未发布');
  return submitListening(this.db,level,id,dto);
 }
 @Get(':id') async get(@Param('id') id:string){
  const {level,index}=await chapterIdentity(this.db,id);
  const history=await this.db.storyChapterCompletion.findMany({where:{level},orderBy:{chapterIndex:'asc'}});
  if(index>0&&!history.some(h=>h.chapterIndex===index-1))throw new BadRequestException('请先完成上一章');
  const previous=history.find(h=>h.chapterIndex===index-1),saved=history.find(h=>h.chapterIndex===index);
  const {chapter,revisionId,version,senseIds}=await publishedRevision(this.db,id,saved?(saved.revisionId||id+':v1'):undefined);
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({select:{id:true,text:true,mastery:true,banks:{select:{bankId:true}}}});
  const selected=words.filter(w=>!settings?.currentBankId||w.banks.some(b=>b.bankId===settings.currentBankId));
  const selectedIds=new Set(selected.map(w=>w.id));
  const bank=new Map(words.map(w=>[normalizeStoryTerm(w.text),w]));
  const targetWords=chapter.targets.map(t=>{const w=(t.forms||[normalizeStoryTerm(t.text)]).map(s=>bank.get(s)).find(Boolean);return {...t,forms:t.forms||[normalizeStoryTerm(t.text)],wordId:w?.id??null,bankTerm:w?.text??null,matchKind:w?(normalizeStoryTerm(w.text)===normalizeStoryTerm(t.text)?'exact':'form'):null,mastery:w?.mastery??null,inTargetBank:!!w&&selectedIds.has(w.id),senseEvidence:t.evidence??null}});
  const ids=[...new Set(targetWords.flatMap(t=>t.wordId?[t.wordId]:[]))];
  const encounters=ids.length?await this.db.vocabularyEncounter.findMany({where:{wordId:{in:ids},kind:{in:['story_lookup','story_understood','story_used','reading_lookup','reading_understood','chat_used','story_recall_known','story_recall_missed']}},orderBy:{createdAt:'desc'},select:{wordId:true,kind:true,createdAt:true}}):[];
  const latest=new Map<string,Date>(),lookup=new Map<string,Date>(),understood=new Map<string,Date>(),recallResult=new Map<string,string>();
  for(const e of encounters){
   if(!latest.has(e.wordId))latest.set(e.wordId,e.createdAt);
   if((e.kind==='story_recall_known'||e.kind==='story_recall_missed')&&!recallResult.has(e.wordId))recallResult.set(e.wordId,e.kind);
   if((e.kind==='story_lookup'||e.kind==='reading_lookup')&&!lookup.has(e.wordId))lookup.set(e.wordId,e.createdAt);
   if((e.kind==='story_understood'||e.kind==='reading_understood')&&!understood.has(e.wordId))understood.set(e.wordId,e.createdAt);
  }
  const {plan:adaptive}=await readAdaptivePlan(this.db,level,index);
  const progress=await readSenseProgress(this.db,[...senseIds.values()],{level});
  const dueSenses=new Set((await this.db.senseReviewCard.findMany({where:{level,senseId:{in:[...senseIds.values()]},dueAt:{lte:new Date()}},select:{senseId:true}})).map(c=>c.senseId));
  const targets=targetWords.map(t=>{
   const senseId=senseIds.get(t.text)!;
   const senseProgress=progress.get(senseId)||summarizeSense([]);
   return {...t,senseId,senseProgress,srsDue:dueSenses.has(senseId),lastEncounter:t.wordId?latest.get(t.wordId)??null:null,recallMissed:senseProgress.missed>0,needsReview:senseProgress.status==='looked-up',wordRecallMissed:!!t.wordId&&recallResult.get(t.wordId)==='story_recall_missed'};
  });
  const opening=await previousOpening(this.db,level,index,previous),recall=recallText(chapter.recalls,history);
  const body=storyText(chapter),evidence=lexicalEvidence([opening,recall,body].filter(Boolean).join('\n\n'),words);
  const learner=learnerDifficulty([opening,recall,body].filter(Boolean).join('\n\n'),words);
  const rule=levelRules[level];
  const limit=previous?.difficulty==='hard'||evidence.newPercent>5?rule.focus[0]:adaptive.focusLimit;
  const focus=targets.filter(t=>t.srsDue||t.senseProgress.status!=='recalled').sort((a,b)=>Number(b.srsDue)-Number(a.srsDue)||sensePriority(b.senseProgress)-sensePriority(a.senseProgress)||Number(b.inTargetBank)-Number(a.inTargetBank)||Number(b.mastery==='NEW')-Number(a.mastery==='NEW')||Number(!!b.wordId)-Number(!!a.wordId)||(a.lastEncounter?.getTime()??0)-(b.lastEncounter?.getTime()??0)||Number(b.kind==='review')-Number(a.kind==='review')).slice(0,limit).map(t=>t.text);
  const {correct,reference,choices,recalls,...publicChapter}=chapter;
  return {...publicChapter,scenes:await resolveSceneAssets(this.db,chapter),revisionId,version,level,rate:rule.rate,choices:choices.map(c=>c.label),opening,recall,words:wordCount(body),targets,focus,evidence,learner,adaptive:{...adaptive,focusLimit:limit,recallLimit:Math.min(adaptive.recallLimit,limit)},audit:textAudit(body,chapter.targets,matchVocabulary,level),saved:saved?{...saved,reference,effect:choices[saved.choice].effect,correctIndex:correct}:null};
 }
 @Post(':id/encounter') async encounter(@Param('id') id:string,@Body() dto:StoryEncounterDto){
  const {level,index}=await chapterIdentity(this.db,id);
  if(index>0&&!await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
  const saved=await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index}}});
  const {chapter,revisionId}=await publishedRevision(this.db,id,saved?(saved.revisionId||id+':v1'):dto.revisionId);
  const target=chapter.targets.find(t=>t.text===dto.target);
  if(!target||!matchVocabulary(storyText(chapter),target.text))throw new BadRequestException('该词不属于本章目标词');
  const candidates=target.forms||[normalizeStoryTerm(target.text)];
  const words=await this.db.word.findMany({select:{id:true,text:true}});
  const bank=new Map(words.map(w=>[normalizeStoryTerm(w.text),w]));
  const word=candidates.map(t=>bank.get(t)).find(Boolean);
  const day=new Date().toISOString().slice(0,10);
  return this.db.$transaction(async tx=>{
   await persistTargetFeedback(tx,revisionId,target.text,dto.kind);
   if(!word)return {recorded:true,linkedWord:false};
   if(dto.kind==='story_recall_known'||dto.kind==='story_recall_missed'){
    const recallId=encounterId(['story-recall',id,word.id,day]);
    await tx.vocabularyEncounter.upsert({where:{id:recallId},create:{id:recallId,wordId:word.id,kind:dto.kind},update:{kind:dto.kind,createdAt:new Date()}});
   }else{
    const kinds=dto.kind==='story_understood'?['story_lookup','story_understood']:['story_lookup'];
    await tx.vocabularyEncounter.createMany({data:kinds.map(kind=>({id:encounterId(['story',id,word.id,kind,day]),wordId:word.id,kind})),skipDuplicates:true});
   }
   return {recorded:true,linkedWord:true};
  });
 }
 @Post(':id/complete') async complete(@Param('id') id:string,@Body() dto:CompleteDto){
  const {level,index}=await chapterIdentity(this.db,id),answer=dto.answer.trim();
  if(!/[A-Za-z]/.test(answer))throw new BadRequestException('请先填写英文回应');
  const existing=await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index}}});
  if(existing){if(existing.id!==dto.id)throw new BadRequestException('本章已经完成，请重新打开章节');const {chapter}=await publishedRevision(this.db,id,existing.revisionId||id+':v1');return {...existing,reference:chapter.reference,effect:chapter.choices[existing.choice].effect,correctIndex:chapter.correct}}
  if(index>0&&!await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
  const {chapter,revisionId}=await publishedRevision(this.db,id,dto.revisionId);
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({where:settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{},select:{id:true,text:true}});
  const matches=words.filter(w=>matchVocabulary(answer,w.text));
  try{return await this.db.$transaction(async tx=>{
    const saved=await tx.storyChapterCompletion.create({data:{id:dto.id,level,chapterIndex:index,revisionId,choice:dto.choice,correct:dto.answerIndex===chapter.correct,answer,difficulty:dto.difficulty}});
    if(matches.length)await tx.vocabularyEncounter.createMany({data:matches.map(w=>({id:encounterId(['story',dto.id,w.id,'story_used']),wordId:w.id,kind:'story_used'})),skipDuplicates:true});
    return {...saved,reference:chapter.reference,effect:chapter.choices[dto.choice].effect,correctIndex:chapter.correct};
  })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('章节已保存，请重新打开');throw e}
 }
}

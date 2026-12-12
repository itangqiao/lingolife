import {saveReadingAttempt,readingAttemptHistory} from './studio-reading-attempt';
import {readStudioSeriesForDocument} from './studio-reading-series';
import { BadRequestException, ConflictException, Body, Controller, Delete, Get, Headers, HttpException, HttpStatus, Injectable, NotFoundException, OnModuleDestroy, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { Mastery, Prisma, PrismaClient } from '@prisma/client';
import {isReadingLabDraft,isReadingLabPublication} from './reading-lab-publication-contract';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { normalizeName, normalizeWord } from './normalize';
import { readVocabularyMilestones, captureVocabularySnapshot } from './vocabulary-milestones';
import { previewKnownWords, applyKnownWords } from './known-word-import';
import { readReadingCatalog, startReadingLab, resumeReadingLab, lookupReadingLab, finishReadingLab, readDocumentCoverage, readReadingGrowth } from './reading-lab';
import {readReadingSenseRecognition,saveReadingSenseRecognition} from './reading-sense-recognition';
import {readQueueEvidence} from './reading-queue-evidence';
import {readReadingPlans,saveReadingPlan,archiveReadingPlan,reportReadingPlan} from './reading-plans';
import {readReadingPlanRetention,readGlobalReadingReinforcement} from './reading-plan-retention';
import {readJointLearningProgress,parseJointIds} from './joint-learning-progress';
import {readServerJointPlan,mutateServerJointPlan,readStoredJointPlanProgress,listJointPlanArchive,readJointPlanComparison} from './joint-plan-store';
import {readLearningTrend} from './learning-trend';
import {readStrategyObservations,saveStrategyObservation,freezeStrategyObservation,readStrategyRepeatEvidence,readDailyStrategyObservations,saveStrategyExecution} from './strategy-observation';
import {readBreadthRetention} from './breadth-retention-observation';
import {syncActiveSamples} from './vocabulary-active-timing';
import { readReadingRadar, saveReadingRadar, fillRadarMeaning } from './reading-radar';
import { captureReadingLookup } from './reading-auto-capture';
import { listFrequencySnapshots, readFrequencyQueue } from './frequency-queue';
import { expansionQueue, expansionKind, confirmExpansion, deferExpansion } from './breadth-expansion';
import { readBreadthGaps } from './breadth-gaps';
import { readBreadthPool } from './breadth-pool';
import { readBreadthFill, applyBreadthFill } from './breadth-fill';
import { readDailyBreadthSchedule } from './breadth-schedule';
import { saveGapBatch } from './breadth-gap-batch';
import { readBreadthStatus, recordBreadthDecision, type BreadthAction } from './breadth-learning';
import { readCorpusCollocations, saveCorpusCollocation } from './corpus-collocations';
import { dictionaryReferences } from './ecdict-import';
import { normalizeStoryTerm } from './story-forms';
import { registerLexemes } from './shared-lexicon';
import { ratePersonalSense, personalSenseQueue } from './personal-sense-srs';
import { personalSenseDiagnostics } from './personal-sense-diagnostics';
import { personalSenseDaily } from './personal-sense-daily';
import { missingExampleQueue, fillSenseExample } from './personal-sense-examples';
import { inspectCurationQuality } from './curation-quality';
import { curationBatchItems } from './curation-history';
import { undoItems, undoPlan } from './curation-undo';
import { listSenseExamples, saveSenseExample, recordSenseExample, manageSenseExample, type ExampleAction } from './sense-example-library';
import { readCollocations, saveCollocation, archiveCollocation, setCollocationMastery, type CollocationKind } from './sense-collocations';
import { readContextReport } from './sense-context-diagnostics';
import { issuePersonalQuiz, answerPersonalQuiz, type QuizMode } from './personal-sense-quiz';
import { issueCollocationQuiz, answerCollocationQuiz, type CollocationQuizMode } from './collocation-quiz';
import { readProductionFeedback, reviewProduction, recheckProductionRevision, type FeedbackProvider } from './collocation-production-feedback';
import { saveProductionRevision, readProductionRevision, readProductionHistory, productionCategories, type ProductionCategory } from './collocation-production-history';
import { issueErrorTransfer, answerErrorTransfer, readErrorTransferReport } from './collocation-error-transfer';
import { issueComposition, answerComposition, readCompositions, readCompositionRecommendation, compositionSupports, type CompositionSupport } from './collocation-composition';
import { reviewComposition, readCompositionFeedback } from './collocation-composition-feedback';
import { compositionModes, type CompositionMode } from './collocation-exam-composition-content';
import { collocationReviewQueue, rateCollocation } from './collocation-srs';
import {readRecognitionRounds,saveRecognitionRound} from './collocation-recognition';
import { sourceSnapshot, referencePart, canChangeWordIdentity, canDeleteWord } from './vocabulary-management';
import { referenceBackfill, type BackfillField } from './reference-backfill';
import { buildCurationReferences, groupCurationParts, mergeWordPartSummary, normalizeCurationItems, newCurationItems, dictionaryCurationCandidates } from './sense-curation';
import { senseReference } from './personal-sense-reference';
import { parseCurationFilter, curationWordWhere } from './curation-filter';
import { parseLegacy } from './legacy';
import { legacyHistoryEvidence, makeActivityWeek, parseLearningHistory, readDaily } from './learning-history';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import { encounterId, matchVocabulary, rankVocabulary, sampleReading } from './recurrence';
import {readVocabularyTransfer} from './vocabulary-transfer-report';
import {readWordProfile} from './word-profile';
import {readWordLifecycle} from './word-lifecycle';
class BankDto { @IsString() @MaxLength(120) name!: string; }
class WordDto { @IsString() @MaxLength(200) text!: string; @IsOptional() @IsString() @MaxLength(2000) meaning?: string; @IsOptional() @IsString() @MaxLength(100) part?: string; @IsOptional() @IsString() @MaxLength(200) phonetic?: string; @IsOptional() @IsString() @MaxLength(4000) example?: string; }
class EditWordDto { @IsOptional() @IsString() @MaxLength(200) spelling?:string; @IsString() @MaxLength(2000) meaning!:string; @IsString() @MaxLength(100) part!:string; @IsString() @MaxLength(200) phonetic!:string; @IsString() @MaxLength(4000) example!:string; }
class NewWordDto extends EditWordDto { @IsString() @MaxLength(200) text!:string; @IsEnum(Mastery) mastery!:Mastery; }
class WordSenseDto { @IsString() @MaxLength(100) part!:string; @IsString() @MaxLength(2000) meaning!:string; @IsString() @MaxLength(4000) example!:string; }
class CollocationRatingDto { @IsUUID() id!:string; @IsInt() @Min(0) version!:number; @IsInt() @Min(0) reviewVersion!:number; @IsInt() @Min(1) @Max(4) rating!:number; }
class CollocationQuizDto { @IsOptional() @IsIn(['cloze','recall','contrast','production']) mode?:CollocationQuizMode; @IsOptional() @IsString() @MaxLength(100) bankId?:string; @IsOptional() @IsInt() @Min(1) @Max(10) limit?:number; @IsOptional() @IsString() @MaxLength(100) senseId?:string; }
class CompositionDto { @IsOptional() @IsIn([...compositionSupports]) support?:CompositionSupport; @IsOptional() @IsIn([...compositionModes]) mode?:CompositionMode; @IsOptional() @IsString() @MaxLength(100) bankId?:string; @IsOptional() @IsIn(['A1','A2','B1','B2','C1','C2']) level?:string; }
class CompositionAnswerDto { @IsString() @MaxLength(4000) response!:string; }
class ErrorTransferDto { @IsOptional() @IsString() @MaxLength(100) ruleId?:string; @IsOptional() @IsString() @MaxLength(100) bankId?:string; @IsOptional() @IsString() @MaxLength(100) senseId?:string; @IsOptional() @IsIn(['grammar','collocation']) category?:string; }
class ErrorTransferAnswerDto { @IsInt() @Min(0) @Max(3) selected!:number; }
class ProductionRevisionDto { @IsString() @MaxLength(2000) response!:string; }
class ProductionFeedbackDto { @IsIn(['api','codex']) provider!:FeedbackProvider; @IsBoolean() consent!:boolean; }
class CollocationAnswerDto { @IsString() @MaxLength(2000) answer!:string; }
class PersonalQuizDto { @IsIn(['meaning','blank','mixed']) mode!:QuizMode; @IsOptional() @IsBoolean() novelContext?:boolean; @IsOptional() @IsString() @MaxLength(100) bankId?:string; @IsOptional() @IsInt() @Min(1) @Max(10) limit?:number; @IsOptional() @IsString() @MaxLength(100) senseId?:string; }
class PersonalQuizAnswerDto { @IsString() @MaxLength(2000) answer!:string; }
class PersonalSenseRatingDto { @IsUUID() id!:string; @IsInt() @Min(0) version!:number; @IsInt() @Min(1) @Max(4) rating!:number; @IsOptional() @IsString() @MaxLength(200) exampleId?:string; @IsOptional() @IsString() @MaxLength(4000) example?:string; }
class CollocationDto { @IsString() @MaxLength(200) phrase!:string; @IsString() @MaxLength(1000) meaning!:string; @IsIn(['collocation','fixed','phrasal','pattern']) kind!:CollocationKind; @IsOptional() @IsString() @MaxLength(200) sourceExampleId?:string; @IsString() @MaxLength(200) senseFingerprint!:string; }
class EditCollocationDto extends CollocationDto { @IsInt() @Min(0) version!:number; }
class CorpusSaveDto { @IsString() @MaxLength(128) snapshotId!:string; @IsString() @MaxLength(32) pos!:string; @IsString() @MaxLength(32) relation!:string; @IsString() @MaxLength(200) partner!:string; @IsString() @MaxLength(200) senseId!:string; @IsString() @MaxLength(200) phrase!:string; @IsString() @MaxLength(1000) meaning!:string; }
class CollocationMasteryDto { @IsString() @MaxLength(200) senseFingerprint!:string; @IsInt() @Min(0) version!:number; @IsEnum(Mastery) mastery!:Mastery; }
class CollocationArchiveDto { @IsString() @MaxLength(200) senseFingerprint!:string; @IsInt() @Min(0) version!:number; @IsBoolean() archived!:boolean; }
class ManageSenseExampleDto { @IsIn(['primary','archive','restore','replace']) action!:ExampleAction; @IsInt() @Min(0) version!:number; @IsOptional() @IsString() @MaxLength(4000) replacement?:string; }
class FillSenseExampleDto { @IsString() @MaxLength(4000) example!:string; @IsInt() @Min(0) version!:number; @IsString() @MaxLength(200) text!:string; @IsOptional() @IsString() @MaxLength(200) sourceId?:string; @IsOptional() @IsString() @MaxLength(500) sourceLocation?:string; }
class SenseArchiveDto { @IsBoolean() archived!:boolean; }
class CurationUndoDto { @IsString() @MaxLength(64) token!:string; }
class BankMemberDto { @IsString() @MaxLength(100) wordId!:string; }
class SenseCurationItemDto { @IsString() @MaxLength(100) wordId!:string; @IsOptional() @IsString() @MaxLength(200) expectedText?:string; @IsString() @MaxLength(100) part!:string; @IsString() @MaxLength(2000) meaning!:string; @IsOptional() @IsString() @MaxLength(4000) example?:string; }
class SenseCurationLookupDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsString({each:true}) @MaxLength(200,{each:true}) words!:string[]; }
class SenseCurationDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({each:true}) @Type(()=>SenseCurationItemDto) items!:SenseCurationItemDto[]; }
class BreadthFillItemDto {
 @IsString() @MaxLength(100) wordId!:string;
 @IsString() @MaxLength(200) expectedText!:string;
 @IsIn(['dictionary','manual']) mode!:'dictionary'|'manual';
 @IsOptional() @IsString() @MaxLength(128) snapshotId?:string;
 @IsOptional() @IsString() @MaxLength(64) token?:string;
 @IsOptional() @IsString() @MaxLength(2000) meaning?:string;
 @IsOptional() @IsString() @MaxLength(100) part?:string;
 @IsOptional() @IsString() @MaxLength(200) phonetic?:string;
}
class BreadthFillDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({each:true}) @Type(()=>BreadthFillItemDto) items!:BreadthFillItemDto[]; }
class ReferenceBackfillItemDto { @IsString() @MaxLength(100) wordId!:string; @IsIn(['part','meaning']) field!:BackfillField; @IsString() @MaxLength(64) token!:string; }
class ReferenceBackfillDto { @IsOptional() @IsString() @MaxLength(100) bankId?:string; @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({each:true}) @Type(()=>ReferenceBackfillItemDto) items!:ReferenceBackfillItemDto[]; }
const referenceBackfillSelect={id:true,text:true,normalized:true,part:true,meaning:true,lexemeKey:true,lexeme:{select:{text:true,profiles:{select:{headword:true,pos:true,cefr:true,sourceId:true,rowNumber:true,source:{select:{title:true,version:true,sourceUrl:true,attribution:true}}}},senses:{select:{id:true,meaning:true,cefr:true,source:true,evidence:true,reviewedAt:true}}}}} satisfies Prisma.WordSelect;
class ImportDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(5000) @ValidateNested({each:true}) @Type(() => WordDto) words!: WordDto[]; }
class GapDraftDto {
 @IsIn(['sense','collocation']) kind!:'sense'|'collocation';
 @IsString() @MaxLength(200) wordId!:string; @IsString() @MaxLength(200) expectedText!:string;
 @IsString() @MaxLength(128) snapshotId!:string; @IsString() @MaxLength(2000) meaning!:string;
 @IsOptional() @IsString() @MaxLength(100) part?:string; @IsOptional() @IsString() @MaxLength(4000) example?:string;
 @IsOptional() @IsString() @MaxLength(2200) sourceLine?:string;
 @IsOptional() @IsString() @MaxLength(32) pos?:string; @IsOptional() @IsString() @MaxLength(32) relation?:string; @IsOptional() @IsString() @MaxLength(200) partner?:string;
 @IsOptional() @IsString() @MaxLength(200) senseId?:string; @IsOptional() @IsString() @MaxLength(200) senseFingerprint?:string; @IsOptional() @IsString() @MaxLength(200) phrase?:string;
}
class GapBatchDto { @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({each:true}) @Type(()=>GapDraftDto) items!:GapDraftDto[]; }
class ExpansionConfirmDto { @IsString() @MaxLength(200) senseId!:string; @IsString() @MaxLength(200) senseFingerprint!:string; @IsOptional() @IsString() @MaxLength(200) fingerprint?:string; @IsOptional() @IsInt() @Min(0) version?:number; }
class ExpansionDeferDto extends ExpansionConfirmDto { @IsUUID() requestId!:string; }
class BreadthDecisionDto { @IsUUID() id!:string; @IsIn(['known','later']) action!:BreadthAction; }
class MasteryDto { @IsEnum(Mastery) mastery!: Mastery; }
class KnownWordsDto { @IsString() @MaxLength(2000000) text!:string; @IsIn(['txt','csv','tsv']) format!:'txt'|'csv'|'tsv'; @IsInt() @Min(0) @Max(100) column!:number; @IsBoolean() header!:boolean; @IsString() @MaxLength(255) sourceName!:string; }
class KnownApplyDto extends KnownWordsDto { @IsString() @MaxLength(64) id!:string; @IsBoolean() confirmed!:boolean; }
class RadarPlanDto { @IsString() @MaxLength(64) digest!:string; @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @IsString({each:true}) @MaxLength(200,{each:true}) tokens!:string[]; }
class RadarMeaningDto { @IsString() @MaxLength(200) token!:string; @IsString() @MaxLength(2000) meaning!:string; }
class ReadingLabStartDto { @IsUUID() id!:string; @IsString() @MaxLength(200) passageId!:string; @IsIn(['full','skim','scan']) strategy!:'full'|'skim'|'scan'; @IsOptional() @IsBoolean() assessment?:boolean; }
class ReadingLabLookupDto { @IsString() @MaxLength(200) token!:string; @IsBoolean() capture!:boolean; }
class ReadingLabFinishDto { @IsInt() @Min(1) @Max(3600) readingSeconds!:number; @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @IsInt({each:true}) answers!:number[]; @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(30) @IsInt({each:true}) @Min(1,{each:true}) @Max(3600000,{each:true}) scanMillis?:number[]; }
class ReadingDto { @IsString() @MaxLength(255) name!: string; @IsString() @MaxLength(8000000) text!: string; }
class AttemptDto { @IsUUID() id!:string; @IsString() @MaxLength(100) wordId!:string; @IsIn(['choice','meaning','listen','mistakes','review']) kind!:string; @IsBoolean() correct!:boolean; }
class SpatialDto { @IsInt() @Min(0) @Max(6) expected!:number; }
class ChoiceDto { @IsInt() @Min(0) @Max(4) scene!:number; @IsInt() @Min(0) @Max(2) choice!:number; }
class MissionDto { @IsString() @MaxLength(4000) answer!:string; @IsEnum(Mastery) mastery!:Mastery; }
class ReadingAutoCaptureDto { @IsString() @MaxLength(200) token!:string; @IsInt() @Min(0) @Max(8000000) offset!:number; @IsInt() @Min(0) @Max(8000000) pageStart!:number; }
class ReadingEncounterDto { @IsString() @MaxLength(100) wordId!:string; @IsOptional() @IsString() @MaxLength(100) documentId?:string; @IsInt() @Min(0) @Max(8000000) offset!:number; @IsIn(['reading_lookup','reading_understood']) kind!:string; }
class PositionDto { @IsInt() @Min(0) @Max(8000000) position!: number; }
@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy { async onModuleDestroy() { await this.$disconnect(); } }
@Controller()
export class AppController {
  constructor(private readonly db: Database) {}
  @Get('health') health() { return { ok: true }; }
  @Get('activity') async activity(@Query('timeZone') timeZone?:string) {
    const zone=timeZone||'UTC',now=new Date();
    if(typeof zone!=='string'||zone.length>100)throw new BadRequestException('无效时区');
    try{new Intl.DateTimeFormat('en-US',{timeZone:zone});}catch{throw new BadRequestException('无效时区');}
    const [attempts,chats,history]=await Promise.all([
      this.db.practiceAttempt.findMany({where:{createdAt:{gte:new Date(now.getTime()-8*86400000),lte:now}},select:{createdAt:true,kind:true}}),
      this.db.chatMessage.count({where:{role:'user'}}),
      this.db.legacyLearningHistory.findUnique({where:{id:1}})
    ]);
    return {days:makeActivityWeek(now,zone,attempts,readDaily(history?.daily)),chats,legacyChats:history?.chatCount??0,historyRestored:!!history};
  }
  @Get('backup/export') async exportBackup(@Res({passthrough:true}) response:Response) {
    const data=await this.db.$transaction(async tx=>({
      words:await tx.word.findMany(),wordSenses:await tx.wordSense.findMany(),senseCurationBatches:await tx.senseCurationBatch.findMany(),wordSenseExamples:await tx.wordSenseExample.findMany(),wordSenseCollocations:await tx.wordSenseCollocation.findMany(),wordSenseCollocationQuizzes:await tx.wordSenseCollocationQuiz.findMany(),wordSenseCollocationFeedback:await tx.wordSenseCollocationFeedback.findMany(),wordSenseCollocationRevisions:await tx.wordSenseCollocationRevision.findMany(),wordSenseErrorTransfers:await tx.wordSenseErrorTransfer.findMany(),wordSenseCollocationCompositions:await tx.wordSenseCollocationComposition.findMany(),wordSenseCompositionFeedback:await tx.wordSenseCompositionFeedback.findMany(),wordSenseCollocationReviews:await tx.wordSenseCollocationReview.findMany(),collocationRecognitionRounds:await tx.collocationRecognitionRound.findMany(),wordSenseReviews:await tx.wordSenseReview.findMany(),wordSenseQuizzes:await tx.wordSenseQuiz.findMany(),banks:await tx.bank.findMany(),bankWords:await tx.bankWord.findMany(),
      settings:await tx.appSetting.findMany(),jointLearningPlanStores:await tx.jointLearningPlanStore.findMany(),jointLearningPlanArchives:await tx.jointLearningPlanArchive.findMany(),strategyObservations:await tx.strategyObservation.findMany(),strategyExecutionDays:await tx.strategyExecutionDay.findMany(),readingDocuments:await tx.readingDocument.findMany(),
      reviewSchedules:await tx.reviewSchedule.findMany(),practiceAttempts:await tx.practiceAttempt.findMany(),phoneticsAttempts:await tx.phoneticsAttempt.findMany(),shadowingAttempts:await tx.shadowingAttempt.findMany(),connectedSpeechAttempts:await tx.connectedSpeechAttempt.findMany(),intensiveDictationAttempts:await tx.intensiveDictationAttempt.findMany(),mediaVocabularyCaptures:await tx.mediaVocabularyCapture.findMany(),wordFamilies:await tx.wordFamily.findMany(),wordFamilyMembers:await tx.wordFamilyMember.findMany(),wordFamilyAttempts:await tx.wordFamilyAttempt.findMany(),wordFormationAttempts:await tx.wordFormationAttempt.findMany(),wordFormationTransferAttempts:await tx.wordFormationTransferAttempt.findMany(),wordFamilyRelationReviews:await tx.wordFamilyRelationReview.findMany(),semanticContrastAttempts:await tx.semanticContrastAttempt.findMany(),registerRewriteAttempts:await tx.registerRewriteAttempt.findMany(),rewriteDiagnostics:await tx.rewriteDiagnostic.findMany(),rewriteDiagnosticIssues:await tx.rewriteDiagnosticIssue.findMany(),errorDrillAttempts:await tx.errorDrillAttempt.findMany(),errorRetentionAttempts:await tx.errorRetentionAttempt.findMany(),grammarPathAttempts:await tx.grammarPathAttempt.findMany(),sentenceStructureAttempts:await tx.sentenceStructureAttempt.findMany(),personalSentences:await tx.personalSentence.findMany(),personalSentenceAnalyses:await tx.personalSentenceAnalysis.findMany(),personalSentenceReadingAttempts:await tx.personalSentenceReadingAttempt.findMany(),
      learningJourneys:await tx.learningJourney.findMany(),missionAnswers:await tx.missionAnswer.findMany(),
      chatSessions:await tx.chatSession.findMany(),chatMessages:await tx.chatMessage.findMany(),
      legacyBackups:await tx.legacyBackup.findMany(),legacyLearningHistory:await tx.legacyLearningHistory.findMany(),vocabularyEncounters:await tx.vocabularyEncounter.findMany(),lifeEventAttempts:await tx.lifeEventAttempt.findMany(),storyChapterCompletions:await tx.storyChapterCompletion.findMany(),storyTargetFeedback:await tx.storyTargetFeedback.findMany(),senseReviewCards:await tx.senseReviewCard.findMany(),senseReviewLogs:await tx.senseReviewLog.findMany(),senseUsageAttempts:await tx.senseUsageAttempt.findMany(),storyRoleScenarios:await tx.storyRoleScenario.findMany(),storyRoleSessions:await tx.storyRoleSession.findMany(),storyWorldCharacters:await tx.storyWorldCharacter.findMany(),storyWorldEvents:await tx.storyWorldEvent.findMany(),storyWorldStates:await tx.storyWorldState.findMany(),storyWorldDecisions:await tx.storyWorldDecision.findMany(),storyLifePlaces:await tx.storyLifePlace.findMany(),storyLifeActivities:await tx.storyLifeActivity.findMany(),storyLifeActions:await tx.storyLifeAction.findMany(),storyMissionClaims:await tx.storyMissionClaim.findMany(),storyListeningLessons:await tx.storyListeningLesson.findMany(),storyListeningAttempts:await tx.storyListeningAttempt.findMany(),topicVocabularyAttempts:await tx.topicVocabularyAttempt.findMany(),spiralGrammarAttempts:await tx.spiralGrammarAttempt.findMany(),coreReadingSignals:await tx.coreReadingSignal.findMany(),coreTransferAttempts:await tx.coreTransferAttempt.findMany(),coreReadingCaptures:await tx.coreReadingCapture.findMany(),studioMediaMetadata:await tx.studioMediaMetadata.findMany(),studioMediaOperations:await tx.studioMediaOperation.findMany({include:{items:true}}),studioVisualReviews:await tx.studioVisualReview.findMany(),storyAssets:await tx.storyAsset.findMany(),storySeasons:await tx.storySeason.findMany(),storyVolumes:await tx.storyVolume.findMany(),storyChapters:await tx.storyChapter.findMany(),storyRevisions:await tx.storyRevision.findMany(),lexemes:await tx.lexeme.findMany(),lexemeSenses:await tx.lexemeSense.findMany(),vocabularyProfileSources:await tx.vocabularyProfileSource.findMany(),lexemeProfiles:await tx.lexemeProfile.findMany(),pronunciationSources:await tx.pronunciationSource.findMany(),lexemePronunciations:await tx.lexemePronunciation.findMany(),storyRevisionTargets:await tx.storyRevisionTarget.findMany(),frequencySnapshots:await tx.vocabularyFrequencySnapshot.findMany(),lexemeFrequencies:await tx.lexemeFrequency.findMany(),corpusCollocationSnapshots:await tx.corpusCollocationSnapshot.findMany(),lexemeCorpusCollocations:await tx.lexemeCorpusCollocation.findMany(),dictionaryImportSnapshots:await tx.dictionaryImportSnapshot.findMany(),dictionaryEntryReferences:await tx.dictionaryEntryReference.findMany(),wordBreadthStates:await tx.wordBreadthState.findMany(),wordBreadthDecisions:await tx.wordBreadthDecision.findMany(),expansionBreadthDecisions:await tx.expansionBreadthDecision.findMany(),knownVocabularyImports:await tx.knownVocabularyImport.findMany(),knownVocabularyImportEntries:await tx.knownVocabularyImportEntry.findMany(),readingLabSessions:await tx.readingLabSession.findMany(),readingSenseRecognitions:await tx.readingSenseRecognition.findMany(),readingRadarPlans:await tx.readingRadarPlan.findMany(),vocabularyDailySnapshots:await tx.vocabularyDailySnapshot.findMany()
    }),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:120000});
    response.setHeader('Content-Disposition','attachment; filename="lingolife-database-backup.json"');
    response.setHeader('Cache-Control','no-store');
    return {format:'lingolife-database-backup',version:1,exportedAt:new Date().toISOString(),data};
  }
  @Post('vocabulary/milestones/snapshot') async vocabularySnapshot(){return captureVocabularySnapshot(this.db);}
  @Get('vocabulary/milestones') async milestones(){return readVocabularyMilestones(this.db);}
  @Post('vocabulary/known-import/preview') async knownPreview(@Body() dto:KnownWordsDto){return previewKnownWords(this.db,dto);}
  @Post('vocabulary/known-import/apply') async knownApply(@Body() dto:KnownApplyDto){return applyKnownWords(this.db,dto);}
  @Get('vocabulary/reading/catalog') async readingCatalog(@Query('level') level='B1',@Query('assessment') assessment='false',@Query('targets') targets?:unknown){return readReadingCatalog(this.db,level,assessment==='true',targets);}
  @Post('vocabulary/reading/queue/evidence') async readingQueueEvidence(@Body() raw:unknown){return readQueueEvidence(this.db,raw);}
  @Get('vocabulary/reading/plans') async readingPlans(@Query('page') page?:unknown){return readReadingPlans(this.db,page);}
  @Post('vocabulary/active-timing') async activeTiming(@Body() raw:unknown){return syncActiveSamples(this.db,raw);}
  @Get('vocabulary/reading/breadth-retention') async breadthRetention(){return readBreadthRetention(this.db);}
  @Get('vocabulary/reading/strategy-observations') async strategyObservations(@Query('status') status?:string,@Query('q') q?:string,@Query('cursor') cursor?:string){return readStrategyObservations(this.db,status,q,cursor??null);}
  @Post('vocabulary/reading/strategy-observations') async createStrategyObservation(@Body() raw:unknown){return saveStrategyObservation(this.db,raw);}
  @Get('vocabulary/reading/strategy-observations/daily') async dailyStrategyObservations(){return readDailyStrategyObservations(this.db);}
  @Get('vocabulary/reading/strategy-observations/:id/repeat-evidence') async strategyRepeatEvidence(@Param('id') id:string){return readStrategyRepeatEvidence(this.db,id);}
  @Post('vocabulary/reading/strategy-observations/:id/execution') async strategyExecution(@Param('id') id:string,@Body() raw:unknown){return saveStrategyExecution(this.db,id,raw);}
  @Post('vocabulary/reading/strategy-observations/:id/freeze') async freezeObservation(@Param('id') id:string){return freezeStrategyObservation(this.db,id);}
  @Get('vocabulary/reading/learning-trend') async learningTrend(){return readLearningTrend(this.db);}
  @Get('vocabulary/reading/weekly-review') async weeklyLearningReview(){const data=await readLearningTrend(this.db,new Date(),14);return {asOf:data.asOf,through:data.through,...data.weeks};}
  @Get('vocabulary/reading/joint-plan') async jointPlan(){return readServerJointPlan(this.db);}
  @Post('vocabulary/reading/joint-plan') async saveJointPlan(@Body() raw:unknown){return mutateServerJointPlan(this.db,raw);}
  @Get('vocabulary/reading/joint-plan/comparison') async jointPlanComparison(){return readJointPlanComparison(this.db);}
  @Get('vocabulary/reading/joint-plan/archive') async jointPlanArchive(@Query('before') before:unknown){return listJointPlanArchive(this.db,before);}
  @Get('vocabulary/reading/joint-plan/progress') async storedJointProgress(@Query('since') since:unknown){return readStoredJointPlanProgress(this.db,since);}
  @Get('vocabulary/reading/joint-progress') async jointLearningProgress(@Query('since') since:unknown,@Query('ids') ids:unknown,@Query('until') until:unknown){return readJointLearningProgress(this.db,since,ids,new Date(),until);}
  @Get('vocabulary/reading/reinforcement') async globalReadingReinforcement(@Query('resumeIds') rawIds?:unknown){return readGlobalReadingReinforcement(this.db,new Date(),rawIds===undefined?undefined:parseJointIds(rawIds));}
  @Get('vocabulary/reading/plans/:id/retention') async readingPlanRetention(@Param('id') id:string){return readReadingPlanRetention(this.db,id);}
  @Post('vocabulary/reading/plans') async saveReadingPlan(@Body() raw:unknown){return saveReadingPlan(this.db,raw);}
  @Post('vocabulary/reading/plans/:id/archive') async archiveReadingPlan(@Param('id') id:string,@Body() raw:unknown){return archiveReadingPlan(this.db,id,raw);}
  @Post('vocabulary/reading/plans/:id/report') async reportReadingPlan(@Param('id') id:string,@Body() raw:unknown){return reportReadingPlan(this.db,id,raw);}
  @Post('vocabulary/reading/start') async readingLabStart(@Body() dto:ReadingLabStartDto){return startReadingLab(this.db,dto.id,dto.passageId,dto.strategy,dto.assessment??false);}
  @Get('vocabulary/reading/:id/resume') async readingLabResume(@Param('id') id:string){return resumeReadingLab(this.db,id);}
  @Get('vocabulary/reading/:id/sense-recognition') async readingSenseRecognition(@Param('id') id:string,@Query('term') term:unknown,@Query('paragraph') paragraph:unknown){return readReadingSenseRecognition(this.db,id,term,paragraph);}
  @Post('vocabulary/reading/:id/sense-recognition') async saveReadingSenseRecognition(@Param('id') id:string,@Body() raw:unknown){return saveReadingSenseRecognition(this.db,id,raw);}
  @Post('vocabulary/reading/:id/lookup') async readingLabLookup(@Param('id') id:string,@Body() dto:ReadingLabLookupDto){return lookupReadingLab(this.db,id,dto.token,dto.capture);}
  @Post('vocabulary/reading/:id/finish') async readingLabFinish(@Param('id') id:string,@Body() dto:ReadingLabFinishDto){return finishReadingLab(this.db,id,dto);}
  @Get('vocabulary/reading/growth') async readingLabGrowth(){return readReadingGrowth(this.db);}
  @Post('reading/:id/lookup') async captureDocumentLookup(@Param('id') id:string,@Body() dto:ReadingAutoCaptureDto){return captureReadingLookup(this.db,id,dto);}
  @Get('reading/:id/radar') async readingRadar(@Param('id') id:string){return readReadingRadar(this.db,id);}
  @Post('reading/:id/radar') async saveRadar(@Param('id') id:string,@Body() dto:RadarPlanDto){return saveReadingRadar(this.db,id,dto);}
  @Post('reading/:id/radar/:planId/meaning') async radarMeaning(@Param('id') id:string,@Param('planId') planId:string,@Body() dto:RadarMeaningDto){return fillRadarMeaning(this.db,id,planId,dto);}
  @Get('reading/:id/coverage') async documentCoverage(@Param('id') id:string){return readDocumentCoverage(this.db,id);}
  @Get('reading') async readingList() { return (await this.db.readingDocument.findMany({select:{id:true,name:true,position:true,updatedAt:true,generation:true,seriesKey:true,chapterIndex:true,completedAt:true},orderBy:{updatedAt:'desc'}})).filter(d=>!isReadingLabDraft(d.generation)&&!isReadingLabPublication(d.generation)); }
  @Get('reading/:id/studio-series') async studioReadingSeries(@Param('id') id:string){return readStudioSeriesForDocument(this.db,id)}
  @Get('reading/:id/studio-attempts') async studioReadingHistory(@Param('id') id:string){return readingAttemptHistory(this.db,id)}
  @Post('reading/:id/studio-attempts') async studioReadingAttempt(@Param('id') id:string,@Body() raw:unknown){return saveReadingAttempt(this.db,id,raw)}
  @Get('reading/:id') async readingGet(@Param('id') id:string) { const document=await this.db.readingDocument.findUnique({where:{id},include:{studioContent:{select:{level:true,candidate:true}}}}); if(!document||isReadingLabDraft(document.generation))throw new NotFoundException('阅读材料不存在'); return isReadingLabPublication(document.generation)?{...document,generation:null,studioContent:null}:document; }
  @Post('reading') async readingCreate(@Body() dto:ReadingDto) { if(!dto.name.trim()||!dto.text.trim())throw new BadRequestException('材料名称和正文不能为空'); return this.db.readingDocument.create({data:{name:dto.name.trim(),text:dto.text.trim()}}); }
  @Post('reading/from-backup/:id') async readingFromBackup(@Param('id') id:string) {
    const existing=await this.db.readingDocument.findUnique({where:{sourceBackupId:id}});if(existing)return existing;
    const backup=await this.db.legacyBackup.findUnique({where:{id}});if(!backup)throw new NotFoundException('备份不存在');
    const data=backup.payload as any;parseLegacy(data);const reading=data.reading;
    if(!reading?.doc?.text?.trim())throw new BadRequestException('此备份没有阅读材料');
    const text=reading.doc.text.trim();if(text.length>8000000||reading.doc.name.length>255)throw new BadRequestException('备份中的阅读材料超过支持的大小');
    let offset=0;for(let i=0;i<reading.index&&offset<text.length;i++){let remaining=text.slice(offset);if(remaining.length<=4000)break;let cut=remaining.lastIndexOf('\n',4000);if(cut<1000)cut=remaining.lastIndexOf(' ',4000);if(cut<1000)cut=4000;offset+=cut;while(offset<text.length&&/\s/u.test(text[offset]))offset++;}
    return this.db.readingDocument.upsert({where:{sourceBackupId:id},create:{sourceBackupId:id,name:reading.doc.name,text,position:offset},update:{}});
  }
  @Patch('reading/:id/position') async readingPosition(@Param('id') id:string,@Body() dto:PositionDto) { const document=await this.db.readingDocument.findUnique({where:{id}});if(!document||isReadingLabDraft(document.generation))throw new NotFoundException('阅读材料不存在');if(dto.position>document.text.length)throw new BadRequestException('阅读位置超出正文');return this.db.readingDocument.update({where:{id},data:{position:dto.position},select:{id:true,position:true}}); }
  @Get('recurrence') async recurrence() {
    const settings=await this.db.appSetting.findUnique({where:{id:1}});
    const bankId=settings?.currentBankId;
    const [words,practice,groups]=await Promise.all([
      this.db.word.findMany({where:bankId?{banks:{some:{bankId}}}:{},select:{id:true,text:true,meaning:true,example:true,mastery:true}}),
      this.practice(),
      this.db.vocabularyEncounter.groupBy({by:['wordId','kind'],_count:{_all:true},_max:{createdAt:true}})
    ]);
    const counts:Record<string,number>={reading_lookup:0,reading_understood:0,chat_seen:0,chat_used:0,life_used:0,story_used:0,story_lookup:0,story_understood:0,story_recall_known:0,story_recall_missed:0};
    const records=new Map<string,{wordId:string;last:Date|null;counts:Record<string,number>}>();
    for(const g of groups){counts[g.kind]=(counts[g.kind]||0)+g._count._all;const record=records.get(g.wordId)||{wordId:g.wordId,last:null,counts:{}};record.counts[g.kind]=g._count._all;const date=g._max.createdAt;if(date&&(!record.last||date>record.last))record.last=date;records.set(g.wordId,record);}
    const targets=rankVocabulary(words,practice.schedules,practice.mistakes,[...records.values()],new Date()).map(w=>({...w,counts:records.get(w.id)?.counts||{},last:records.get(w.id)?.last||null}));
    const recent=await this.db.vocabularyEncounter.findMany({take:12,orderBy:[{createdAt:'desc'},{id:'desc'}],include:{word:{select:{text:true}}}});
    return {targets,counts,distinctWords:records.size,recent};
  }
  @Get('recurrence/transfer') async vocabularyTransfer(@Query('filter') filter:unknown,@Query('page') page:unknown){return readVocabularyTransfer(this.db,{filter,page});}
  @Post('recurrence/reading') async readingEncounter(@Body() dto:ReadingEncounterDto) {
    const word=await this.db.word.findUnique({where:{id:dto.wordId}});
    if(!word)throw new NotFoundException('词汇不存在');
    const document=dto.documentId?await this.db.readingDocument.findUnique({where:{id:dto.documentId}}):null;
    if(dto.documentId&&(!document||isReadingLabDraft(document.generation)))throw new NotFoundException('阅读材料不存在');
    const text=document?.text||sampleReading;
    if(dto.offset>=text.length||!matchVocabulary(text.slice(dto.offset,dto.offset+4000),word.text))throw new BadRequestException('当前阅读段落未匹配此词');
    const now=new Date(),day=now.toISOString().slice(0,10);
    const source=document?{readingDocumentId:document.id,readingBaselineMastery:word.mastery,readingBaselineHasMeaning:!!word.meaning.trim()}:{};
    const id=encounterId(['reading',dto.documentId||'sample',dto.offset,dto.wordId,dto.kind,day]);
    if(dto.kind==='reading_understood'){
      const lookupId=encounterId(['reading',dto.documentId||'sample',dto.offset,dto.wordId,'reading_lookup',day]);
      await this.db.vocabularyEncounter.createMany({data:[{id:lookupId,wordId:dto.wordId,kind:'reading_lookup',createdAt:now,...source},{id,wordId:dto.wordId,kind:dto.kind,createdAt:now,...source}],skipDuplicates:true});
    }else await this.db.vocabularyEncounter.createMany({data:[{id,wordId:dto.wordId,kind:dto.kind,createdAt:now,...source}],skipDuplicates:true});
    return {ok:true};
  }
  @Get('practice') async practice() {
    const [schedules,attempts,history]=await Promise.all([this.db.reviewSchedule.findMany(),this.db.practiceAttempt.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],select:{wordId:true,kind:true,correct:true,createdAt:true}}),this.db.legacyLearningHistory.findUnique({where:{id:1}})]);
    const last=new Map<string,boolean>();let completed=history?.practiceCompleted??0,correct=history?.practiceCorrect??0;
    for(const a of attempts){if(a.kind==='review')continue;completed++;if(a.correct)correct++;if(!last.has(a.wordId))last.set(a.wordId,a.correct);}
    if(Array.isArray(history?.mistakes))for(const id of history.mistakes){if(typeof id==='string'&&!last.has(id))last.set(id,false);}
    return {schedules,mistakes:[...last].filter(([,ok])=>!ok).map(([id])=>id),completed,correct};
  }
  @Post('practice/attempts') async practiceAttempt(@Body() dto:AttemptDto) {
    return this.db.$transaction(async tx=>{
      const previous=await tx.practiceAttempt.findUnique({where:{id:dto.id}});if(previous){if(previous.wordId!==dto.wordId||previous.kind!==dto.kind||previous.correct!==dto.correct)throw new BadRequestException('练习记录编号冲突');return {ok:true};}
      const word=await tx.word.findUnique({where:{id:dto.wordId},select:{id:true,meaning:true}});if(!word)throw new NotFoundException('词汇不存在');
      if(['choice','meaning','review'].includes(dto.kind)&&!word.meaning.trim())throw new BadRequestException('该词待补释义，暂不能记录词义练习或回忆复习');
      await tx.practiceAttempt.create({data:dto});
      if(dto.kind==='review') {const prior=await tx.reviewSchedule.findUnique({where:{wordId:dto.wordId}});const step=dto.correct?Math.min(4,(prior?.step||0)+1):0;const days=dto.correct?[1,3,7,14,30][step]:1;const dueAt=new Date(Date.now()+days*86400000);await tx.reviewSchedule.upsert({where:{wordId:dto.wordId},create:{wordId:dto.wordId,step,dueAt,reviews:1},update:{step,dueAt,reviews:{increment:1}}});}
      return {ok:true};
    });
  }
  @Post('words') async createWord(@Body() dto:NewWordDto) { const normalized=normalizeWord(dto.text);if(!normalized)throw new BadRequestException('请输入单词或短语');try{return await this.db.$transaction(async tx=>{await registerLexemes(tx,[dto]);return tx.word.create({data:{lexemeKey:normalizeStoryTerm(dto.text)||null,text:dto.text.trim().replace(/\s+/gu,' '),normalized,meaning:dto.meaning.trim(),part:dto.part.trim(),phonetic:dto.phonetic.trim(),example:dto.example.trim(),mastery:dto.mastery}})})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('这个词汇已经存在');throw e;} }
  private senseData(dto:WordSenseDto){
    const part=dto.part.trim(),meaning=dto.meaning.trim(),example=dto.example.trim();
    if(!part||!meaning)throw new BadRequestException('词性和具体释义不能为空');
    const fingerprint=createHash('sha256').update(JSON.stringify([part,meaning])).digest('hex');
    return {part,meaning,example,fingerprint};
  }
  @Post('practice/collocation-quiz') async collocationQuiz(@Body() dto:CollocationQuizDto){
    return issueCollocationQuiz(this.db,dto.bankId,dto.limit,dto.senseId,dto.mode??'cloze');
  }
  @Get('practice/collocation-quiz/:id/revision') async collocationRevision(@Param('id') id:string){
    return readProductionRevision(this.db,id);
  }
  @Post('practice/collocation-quiz/:id/revision/recheck') async recheckCollocationRevision(@Param('id') id:string,@Body() dto:ProductionFeedbackDto,@Headers('origin') origin?:string,@Headers('content-type') contentType?:string){
    if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源访问模型服务',HttpStatus.FORBIDDEN);
    if(!contentType?.toLowerCase().startsWith('application/json'))throw new BadRequestException('请使用 JSON 请求');
    return recheckProductionRevision(this.db,id,dto.provider,dto.consent);
  }
  @Post('practice/collocation-quiz/:id/revision') async reviseCollocationProduction(@Param('id') id:string,@Body() dto:ProductionRevisionDto){
    return saveProductionRevision(this.db,id,dto.response);
  }
  private productionHistoryQuery(rawPage?:string,category?:string,pending?:string){
    const page=rawPage===undefined?1:Number(rawPage);
    if(rawPage!==undefined&&(typeof rawPage!=='string'||!Number.isInteger(page)||page<1||page>100000))throw new BadRequestException('无效页码');
    if(category!==undefined&&!productionCategories.includes(category as ProductionCategory))throw new BadRequestException('无效问题类别');
    if(pending!==undefined&&pending!=='true'&&pending!=='false')throw new BadRequestException('无效改写筛选');
    return {page,filter:{category:category as ProductionCategory|undefined,pending:pending==='true'}};
  }
  @Get('words/:id/senses/:senseId/collocations/production-history') async collocationProductionHistory(@Param('id') id:string,@Param('senseId') senseId:string,@Query('page') rawPage?:string,@Query('category') category?:string,@Query('pending') pending?:string){
    const query=this.productionHistoryQuery(rawPage,category,pending);
    return readProductionHistory(this.db,id,senseId,query.page,query.filter);
  }
  @Get('practice/collocation-composition/recommendation') async compositionRecommendation(@Query('bankId') bankId?:string,@Query('level') level?:string,@Query('mode') mode:CompositionMode='general',@Query('support') support:CompositionSupport='full'){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库');
    return readCompositionRecommendation(this.db,bankId,level,mode,support);
  }
  @Post('practice/collocation-composition') async composition(@Body() dto:CompositionDto){
    return issueComposition(this.db,dto.bankId,dto.level,dto.mode,dto.support);
  }
  @Get('practice/collocation-composition/:id/feedback') async compositionFeedback(@Param('id') id:string){
    return readCompositionFeedback(this.db,id);
  }
  @Post('practice/collocation-composition/:id/feedback') async reviewCompositionFeedback(@Param('id') id:string,@Body() dto:ProductionFeedbackDto,@Headers('origin') origin?:string,@Headers('content-type') contentType?:string){
    if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源访问模型服务',HttpStatus.FORBIDDEN);
    if(!contentType?.toLowerCase().startsWith('application/json'))throw new BadRequestException('请使用 JSON 请求');
    return reviewComposition(this.db,id,dto.provider,dto.consent);
  }
  @Post('practice/collocation-composition/:id/answer') async compositionAnswer(@Param('id') id:string,@Body() dto:CompositionAnswerDto){
    return answerComposition(this.db,id,dto.response);
  }
  @Get('practice/collocation-composition/history') async compositionHistory(@Query('bankId') bankId?:string,@Query('mode') mode?:CompositionMode,@Query('support') support?:CompositionSupport){
    if(support!==undefined&&!compositionSupports.includes(support))throw new BadRequestException('无效表达提示等级');
    if(mode!==undefined&&!compositionModes.includes(mode))throw new BadRequestException('无效表达任务类型');
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库');
    return {items:await readCompositions(this.db,bankId,mode,support)};
  }
  @Get('practice/collocation-error-transfer/report') async errorTransferReport(@Query('bankId') bankId?:string,@Query('senseId') senseId?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库');
    if(senseId!==undefined&&(typeof senseId!=='string'||!senseId||senseId.length>100))throw new BadRequestException('无效义项');
    return readErrorTransferReport(this.db,bankId,senseId);
  }
  @Post('practice/collocation-error-transfer') async errorTransfer(@Body() dto:ErrorTransferDto){
    return issueErrorTransfer(this.db,dto.bankId,dto.senseId,dto.category,dto.ruleId);
  }
  @Post('practice/collocation-error-transfer/:id/answer') async errorTransferAnswer(@Param('id') id:string,@Body() dto:ErrorTransferAnswerDto){
    return answerErrorTransfer(this.db,id,dto.selected);
  }
  @Get('practice/collocation-production-history') async productionHistoryWorkbench(@Query('page') rawPage?:string,@Query('category') category?:string,@Query('pending') pending?:string,@Query('bankId') bankId?:string,@Query('senseId') senseId?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库');
    if(senseId!==undefined&&(typeof senseId!=='string'||!senseId||senseId.length>100))throw new BadRequestException('无效义项');
    const query=this.productionHistoryQuery(rawPage,category,pending);
    return readProductionHistory(this.db,undefined,senseId,query.page,query.filter,bankId);
  }
  @Get('practice/collocation-quiz/:id/feedback') async collocationFeedback(@Param('id') id:string){
    return readProductionFeedback(this.db,id);
  }
  @Post('practice/collocation-quiz/:id/feedback') async reviewCollocationProduction(@Param('id') id:string,@Body() dto:ProductionFeedbackDto,@Headers('origin') origin?:string,@Headers('content-type') contentType?:string){
    if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源访问模型服务',HttpStatus.FORBIDDEN);
    if(!contentType?.toLowerCase().startsWith('application/json'))throw new BadRequestException('请使用 JSON 请求');
    return reviewProduction(this.db,id,dto.provider,dto.consent);
  }
  @Post('practice/collocation-quiz/:id/answer') async collocationAnswer(@Param('id') id:string,@Body() dto:CollocationAnswerDto){
    return answerCollocationQuiz(this.db,id,dto.answer);
  }
  @Post('practice/personal-sense-quiz') async personalQuiz(@Body() dto:PersonalQuizDto){
    return issuePersonalQuiz(this.db,dto.mode,dto.bankId,dto.limit,dto.senseId,dto.novelContext??false);
  }
  @Post('practice/personal-sense-quiz/:id/answer') async personalQuizAnswer(@Param('id') id:string,@Body() dto:PersonalQuizAnswerDto){
    return answerPersonalQuiz(this.db,id,dto.answer);
  }
  @Get('practice/personal-sense-diagnostics') async personalDiagnostics(@Query('bankId') bankId?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库范围');
    return personalSenseDiagnostics(this.db,bankId);
  }
  @Get('practice/personal-sense-daily') async personalDaily(@Query('bankId') bankId?:string,@Query('timeZone') timeZone='UTC'){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库范围');
    if(typeof timeZone!=='string'||!timeZone||timeZone.length>100)throw new BadRequestException('无效时区');
    return personalSenseDaily(this.db,bankId,timeZone);
  }
  @Get('practice/personal-sense-examples') async personalExamples(@Query('bankId') bankId?:string,@Query('senseId') senseId?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库范围');
    if(senseId!==undefined&&(typeof senseId!=='string'||!senseId||senseId.length>100))throw new BadRequestException('无效义项');
    return missingExampleQueue(this.db,bankId,senseId);
  }
  @Get('words/:id/senses/:senseId/collocations') async senseCollocations(@Param('id') id:string,@Param('senseId') senseId:string){
    return readCollocations(this.db,id,senseId);
  }
  @Post('words/:id/senses/:senseId/collocations') async createCollocation(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:CollocationDto){
    return saveCollocation(this.db,id,senseId,dto);
  }
  @Patch('words/:id/senses/:senseId/collocations/:collocationId') async editCollocation(@Param('id') id:string,@Param('senseId') senseId:string,@Param('collocationId') collocationId:string,@Body() dto:EditCollocationDto){
    return saveCollocation(this.db,id,senseId,dto,{id:collocationId,version:dto.version});
  }
  @Patch('words/:id/senses/:senseId/collocations/:collocationId/archive') async archiveSenseCollocation(@Param('id') id:string,@Param('senseId') senseId:string,@Param('collocationId') collocationId:string,@Body() dto:CollocationArchiveDto){
    return archiveCollocation(this.db,id,senseId,collocationId,dto);
  }
  @Get('words/:id/senses/:senseId/examples') async senseExamples(@Param('id') id:string,@Param('senseId') senseId:string){
    return listSenseExamples(this.db,id,senseId);
  }
  @Get('words/:id/senses/:senseId/examples/report') async senseExampleReport(@Param('id') id:string,@Param('senseId') senseId:string){
    return readContextReport(this.db,id,senseId);
  }
  @Post('words/:id/senses/:senseId/examples') async addSenseExample(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:FillSenseExampleDto){
    return saveSenseExample(this.db,id,senseId,dto,false);
  }
  @Patch('words/:id/senses/:senseId/examples/:exampleId') async manageExample(@Param('id') id:string,@Param('senseId') senseId:string,@Param('exampleId') exampleId:string,@Body() dto:ManageSenseExampleDto){
    return manageSenseExample(this.db,id,senseId,exampleId,dto);
  }
  @Patch('words/:id/senses/:senseId/example') async fillPersonalExample(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:FillSenseExampleDto){
    return fillSenseExample(this.db,id,senseId,dto);
  }
  @Get('practice/collocation-recognition') async collocationRecognitionHistory(){return readRecognitionRounds(this.db);}
  @Post('practice/collocation-recognition') async recordCollocationRecognition(@Body() raw:unknown){return saveRecognitionRound(this.db,raw);}
  @Get('practice/collocation-reviews') async collocationReviews(@Query('bankId') bankId?:string,@Query('limit') rawLimit?:string,@Query('senseId') senseId?:string,@Query('recognition') recognition?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库范围');
    const limit=rawLimit===undefined?10:Number(rawLimit);
    if(rawLimit!==undefined&&(typeof rawLimit!=='string'||!Number.isInteger(limit)||limit<1||limit>10))throw new BadRequestException('每轮搭配数须为 1–10');
    if(senseId!==undefined&&(typeof senseId!=='string'||!senseId||senseId.length>100))throw new BadRequestException('无效义项');
    if(recognition!==undefined&&recognition!=='1')throw new BadRequestException('无效识别模式');
    return collocationReviewQueue(this.db,bankId,new Date(),limit,senseId,recognition==='1');
  }
  @Post('practice/collocation-reviews/:id') async collocationRating(@Param('id') id:string,@Body() dto:CollocationRatingDto){
    return rateCollocation(this.db,id,dto);
  }
  @Get('practice/personal-senses') async personalSensePractice(@Query('bankId') bankId?:string,@Query('limit') rawLimit?:string,@Query('senseId') senseId?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库范围');
    const limit=rawLimit===undefined?10:Number(rawLimit);
    if(rawLimit!==undefined&&(typeof rawLimit!=='string'||!Number.isInteger(limit)||limit<1||limit>10))throw new BadRequestException('每轮义项数须为 1–10');
    if(senseId!==undefined&&(typeof senseId!=='string'||!senseId||senseId.length>100))throw new BadRequestException('无效义项');
    return personalSenseQueue(this.db,bankId,new Date(),limit,senseId);
  }
  @Get('words/:id/sense-reference') async wordSenseReference(@Param('id') id:string){
    const word=await this.db.word.findUnique({where:{id},select:{
      normalized:true,part:true,meaning:true,example:true,
      lexeme:{select:{profiles:{select:{headword:true,pos:true,cefr:true,sourceId:true}},senses:{orderBy:{meaning:'asc'},select:{id:true,meaning:true,cefr:true,source:true,evidence:true,reviewedAt:true}}}}
    }});
    if(!word)throw new NotFoundException('词汇不存在');
    const reference=senseReference(word,word.lexeme?.profiles||[],word.lexeme?.senses||[]);
    const ids=[...new Set(reference.profiles.map(p=>p.sourceId))];
    const sources=await this.db.vocabularyProfileSource.findMany({where:{id:{in:ids}},select:{id:true,title:true,version:true,sourceUrl:true,attribution:true}});
    return {...reference,sources};
  }
  @Get('words/:id/lifecycle') async wordLifecycle(@Param('id') id:string){return readWordLifecycle(this.db,id);}
  @Get('words/:id/profile') async wordProfile(@Param('id') id:string){return readWordProfile(this.db,id);}
  @Get('words/:id/senses') async wordSenses(@Param('id') id:string){
    if(!await this.db.word.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('词汇不存在');
    return this.db.wordSense.findMany({where:{wordId:id},orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,part:true,meaning:true,example:true,archivedAt:true,mastery:true,reviewDueAt:true,reviewVersion:true}});
  }
  @Post('words/:id/senses') async addWordSense(@Param('id') id:string,@Body() dto:WordSenseDto){
    const data=this.senseData(dto);
    try{return await this.db.$transaction(async tx=>{const sense=await tx.wordSense.create({data:{wordId:id,...data}});await recordSenseExample(tx,sense.id,data.fingerprint,data.example,{sourceKind:'manual'});return sense})}
    catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError){if(e.code==='P2002')throw new BadRequestException('该词性及释义已存在（包括归档义项）');if(e.code==='P2003')throw new NotFoundException('词汇不存在')}throw e}
  }
  @Patch('words/:id/senses/:senseId') async editWordSense(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:WordSenseDto){
    const data=this.senseData(dto);
    try{return await this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${senseId} AND "wordId" = ${id} FOR UPDATE`;
      const result=await tx.wordSense.updateMany({where:{id:senseId,wordId:id,archivedAt:null,OR:[{reviewDueAt:null,quizItems:{none:{answeredAt:{not:null}}}},{fingerprint:data.fingerprint}]},data:{...data,reviewVersion:{increment:1}}});
      if(!result.count){
        const sense=await tx.wordSense.findFirst({where:{id:senseId,wordId:id,archivedAt:null},select:{id:true}});
        if(sense)throw new ConflictException('该义项已有学习记录，修改词性或释义请归档后另建义项');
        throw new NotFoundException('当前词条的有效义项不存在');
      }
      await recordSenseExample(tx,senseId,data.fingerprint,data.example,{sourceKind:'manual'});
      return {ok:true};
    })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('该词性及释义已存在（包括归档义项）');throw e}
  }
  @Patch('words/:id/senses/:senseId/archive') async archiveWordSense(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:SenseArchiveDto){
    const changed=await this.db.wordSense.updateMany({where:{id:senseId,wordId:id},data:{archivedAt:dto.archived?new Date():null,reviewVersion:{increment:1}}});
    if(!changed.count)throw new NotFoundException('当前词条的义项不存在');
    return {ok:true};
  }
  @Patch('words/:id/senses/:senseId/mastery') async personalSenseMastery(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:MasteryDto){
    const changed=await this.db.wordSense.updateMany({where:{id:senseId,wordId:id,archivedAt:null},data:{mastery:dto.mastery}});
    if(!changed.count)throw new NotFoundException('当前词条的有效义项不存在');
    return {ok:true};
  }
  @Post('words/:id/senses/:senseId/review') async personalSenseReview(@Param('id') id:string,@Param('senseId') senseId:string,@Body() dto:PersonalSenseRatingDto){
    return ratePersonalSense(this.db,id,senseId,dto);
  }
  @Get('vocabulary/frequency/snapshots') async frequencySnapshots(){return listFrequencySnapshots(this.db);}
  @Get('vocabulary/frequency/queue') async frequencyQueue(@Query('snapshotId') snapshotId:unknown,@Query('band') band:unknown,@Query('page') page:unknown,@Query('mode') mode:unknown){return readFrequencyQueue(this.db,{snapshotId,band,page,mode});}
  @Get('words/:id/corpus-collocations') async corpusCollocations(@Param('id') id:string,@Query('snapshotId') snapshotId:unknown){return readCorpusCollocations(this.db,id,snapshotId);}
  @Post('words/:id/corpus-collocations/save') async saveCorpus(@Param('id') id:string,@Body() dto:CorpusSaveDto){return saveCorpusCollocation(this.db,id,dto);}
  @Get('words/:id/dictionary-references') async dictionaryReference(@Param('id') id:string){const result=await dictionaryReferences(this.db,id);if(!result)throw new NotFoundException('词汇不存在');return result;}
  @Patch('words/:id/senses/:senseId/collocations/:collocationId/mastery') async collocationMastery(@Param('id') id:string,@Param('senseId') senseId:string,@Param('collocationId') collocationId:string,@Body() dto:CollocationMasteryDto){return setCollocationMastery(this.db,id,senseId,collocationId,dto);}
  @Post('vocabulary/breadth/expansion/:kind/:id/later') async expansionLater(@Param('kind') kind:string,@Param('id') id:string,@Body() dto:ExpansionDeferDto){return deferExpansion(this.db,expansionKind(kind),id,dto);}
  @Get('vocabulary/breadth/schedule') async breadthSchedule(){return readDailyBreadthSchedule(this.db);}
  @Get('vocabulary/breadth/fill') async breadthFill(@Query('page') page?:string,@Query('snapshotId') snapshotId?:string,@Query('band') band?:string){return readBreadthFill(this.db,page,new Date(),{snapshotId,band});}
  @Post('vocabulary/breadth/fill') async saveBreadthFill(@Body() dto:BreadthFillDto){return applyBreadthFill(this.db,dto.items);}
  @Get('vocabulary/breadth/pool') async breadthPool(@Query('filter') filter:unknown,@Query('page') page:unknown){return readBreadthPool(this.db,{filter,page});}
  @Get('vocabulary/breadth/gaps') async breadthGaps(@Query('snapshotId') snapshotId:unknown,@Query('band') band:unknown,@Query('page') page:unknown,@Query('filter') filter:unknown,@Query('minimum') minimum:unknown,@Query('sort') sort:unknown){return readBreadthGaps(this.db,{snapshotId,band,page,filter,minimum,sort});}
  @Post('vocabulary/breadth/gaps/batch') async saveBreadthGapBatch(@Body() dto:GapBatchDto){return saveGapBatch(this.db,dto.items);}
  @Get('vocabulary/breadth/expansion') async breadthExpansion(@Query('kind') kind:unknown,@Query('snapshotId') snapshotId:unknown,@Query('band') band:unknown,@Query('category') category:unknown,@Query('multiOnly') multiOnly:unknown,@Query('knownOnly') knownOnly:unknown,@Query('ids') ids:unknown,@Query('scheduled') scheduled:unknown){return expansionQueue(this.db,{kind,snapshotId,band,category,multiOnly,knownOnly,ids,scheduled});}
  @Patch('vocabulary/breadth/expansion/:kind/:id') async expansionConfirm(@Param('kind') kind:string,@Param('id') id:string,@Body() dto:ExpansionConfirmDto){return confirmExpansion(this.db,expansionKind(kind),id,dto);}
  @Get('vocabulary/breadth/status') async breadthStatus(){return readBreadthStatus(this.db);}
  @Post('words/:id/breadth-decision') async breadthDecision(@Param('id') id:string,@Body() dto:BreadthDecisionDto){return recordBreadthDecision(this.db,id,dto);}
  @Patch('words/:id/breadth-confirm') async breadthConfirm(@Param('id') id:string){
   return this.db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${id} FOR UPDATE`;
    const word=await tx.word.findUnique({where:{id},select:{mastery:true,meaning:true}});
    if(!word)throw new NotFoundException('词汇不存在');
    if(!word.meaning.trim())throw new ConflictException('词汇释义已变化，请重新读取');
    await tx.wordBreadthState.deleteMany({where:{wordId:id}});
    if(word.mastery!=='NEW')return {mastery:word.mastery};
    return tx.word.update({where:{id},data:{mastery:'PASSIVE'},select:{mastery:true}});
   });
  }
  @Get('words') async allWords() { return this.db.word.findMany({orderBy:{createdAt:'asc'}}); }
  private async planPartBackfill(tx:Prisma.TransactionClient){
    const words=await tx.word.findMany({where:{part:''},select:{id:true,normalized:true,part:true,lexeme:{select:{profiles:{select:{headword:true,pos:true}}}}}});
    const candidates=words.flatMap(w=>{const part=referencePart(w,w.lexeme?.profiles||[]);return part?[{id:w.id,part}]:[]});
    return {missing:words.length,candidates};
  }
  @Get('words/parts/preview') async previewParts(){
    const {missing,candidates}=await this.planPartBackfill(this.db);
    return {missing,fillable:candidates.length,remaining:missing-candidates.length};
  }
  @Post('words/parts/backfill') async backfillParts(){
    return this.db.$transaction(async tx=>{
      const {missing,candidates}=await this.planPartBackfill(tx);
      const groups=new Map<string,string[]>();
      for(const {id,part} of candidates){const ids=groups.get(part)||[];ids.push(id);groups.set(part,ids)}
      let updated=0;
      for(const [part,ids] of groups)for(let i=0;i<ids.length;i+=500){
        updated+=(await tx.word.updateMany({where:{id:{in:ids.slice(i,i+500)},part:''},data:{part}})).count;
      }
      return {missing,updated,remaining:await tx.word.count({where:{part:''}})};
    },{timeout:120000});
  }
  @Get('words/reference-backfill/preview') async previewReferenceBackfill(@Query('bankId') bankId?:string,@Query('page') rawPage?:string){
    if(bankId!==undefined&&(typeof bankId!=='string'||!bankId||bankId.length>100))throw new BadRequestException('无效词库');
    const page=rawPage===undefined?1:Number(rawPage),pageSize=50;
    if(rawPage!==undefined&&(typeof rawPage!=='string'||!Number.isInteger(page)||page<1||page>100000))throw new BadRequestException('无效页码');
    if(bankId&&!await this.db.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const where:Prisma.WordWhereInput={OR:[{part:''},{meaning:''}],...(bankId?{banks:{some:{bankId}}}:{})};
    const [total,words]=await this.db.$transaction([
      this.db.word.count({where}),
      this.db.word.findMany({where,select:referenceBackfillSelect,orderBy:[{normalized:'asc'},{id:'asc'}],skip:(page-1)*pageSize,take:pageSize})
    ]);
    return {bankId:bankId||null,page,pageSize,total,rows:words.map(referenceBackfill)};
  }
  @Post('words/reference-backfill/apply') async applyReferenceBackfill(@Body() dto:ReferenceBackfillDto){
    const keys=new Set(dto.items.map(item=>JSON.stringify([item.wordId,item.field])));
    if(keys.size!==dto.items.length||dto.items.some(item=>!/^[a-f0-9]{64}$/.test(item.token)))throw new BadRequestException('无效或重复的补全候选');
    return this.db.$transaction(async tx=>{
      if(dto.bankId&&!await tx.bank.findUnique({where:{id:dto.bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
      const scope=dto.bankId?{banks:{some:{bankId:dto.bankId}}}:{};
      const words=await tx.word.findMany({where:{id:{in:dto.items.map(item=>item.wordId)},...scope},select:referenceBackfillSelect});
      const byId=new Map(words.map(word=>[word.id,word]));
      let updated=0;
      for(const item of dto.items){
        const word=byId.get(item.wordId);
        const candidate=word&&referenceBackfill(word).suggestions.find(s=>s.field===item.field&&s.token===item.token);
        if(!word||!candidate)continue;
        const where:Prisma.WordWhereInput={id:word.id,normalized:word.normalized,lexemeKey:word.lexemeKey,[item.field]:'',...scope};
        updated+=(await tx.word.updateMany({where,data:{[item.field]:candidate.value}})).count;
      }
      return {updated,skipped:dto.items.length-updated};
    },{timeout:60000});
  }
  @Get('journey') async journey() { return await this.db.learningJourney.findUnique({where:{id:1}}) || {id:1,spatialIndex:0,sceneIndex:0,alex:45,mia:30,choices:0}; }
  @Post('journey/spatial') async spatial(@Body() dto:SpatialDto) { const current=await this.db.learningJourney.upsert({where:{id:1},create:{id:1},update:{}}); if(current.spatialIndex!==dto.expected||dto.expected>=6)throw new BadRequestException('关卡状态已更改，请刷新后重试'); const changed=await this.db.learningJourney.updateMany({where:{id:1,spatialIndex:dto.expected},data:{spatialIndex:{increment:1}}});if(!changed.count)throw new BadRequestException('关卡状态已更改，请刷新后重试');return this.db.learningJourney.findUnique({where:{id:1}}); }
  @Post('journey/spatial/reset') async resetSpatial() { return this.db.learningJourney.upsert({where:{id:1},create:{id:1},update:{spatialIndex:0}}); }
  @Post('journey/life') async lifeChoice(@Body() dto:ChoiceDto) { const changes=[[[8,0],[5,2],[-2,1]],[[2,10],[3,-1],[1,8]],[[9,2],[6,3],[0,0]],[[1,10],[0,3],[0,-1]],[[10,3],[5,2],[1,1]]];const current=await this.db.learningJourney.upsert({where:{id:1},create:{id:1},update:{}});if(current.sceneIndex!==dto.scene)throw new BadRequestException('剧情已更新，请刷新后重试');const [a,m]=changes[dto.scene][dto.choice];const result=await this.db.learningJourney.updateMany({where:{id:1,sceneIndex:dto.scene,choices:current.choices},data:{alex:Math.max(0,Math.min(100,current.alex+a)),mia:Math.max(0,Math.min(100,current.mia+m)),sceneIndex:Math.min(4,current.sceneIndex+1),choices:{increment:1}}});if(!result.count)throw new BadRequestException('剧情已更新，请刷新后重试');return this.db.learningJourney.findUnique({where:{id:1}}); }
  @Post('journey/life/reset') async resetLife() { return this.db.learningJourney.upsert({where:{id:1},create:{id:1},update:{sceneIndex:0,alex:45,mia:30,choices:0}}); }
  @Get('banks') async list() {
    const [banks, settings] = await Promise.all([this.db.bank.findMany({orderBy:{createdAt:'asc'},include:{words:{include:{word:true}}}}), this.db.appSetting.findUnique({where:{id:1}})]);
    return {currentBankId: settings?.currentBankId ?? null, banks: banks.map(b => ({id:b.id,name:b.name,words:b.words.map(x=>x.word)}))};
  }
  @Post('banks') async create(@Body() dto: BankDto) {
    const name = dto.name.trim().replace(/\s+/gu, ' '); if (!name) throw new BadRequestException('请输入词库名称');
    const nameKey = normalizeName(name);
    try { return await this.db.bank.create({data:{name,nameKey}}); }
    catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code==='P2002') throw new BadRequestException('同名词库已存在'); throw e; }
  }
  @Post('banks/:id/select') async select(@Param('id') id: string) {
    if (!await this.db.bank.findUnique({where:{id}})) throw new NotFoundException('词库不存在');
    await this.db.appSetting.upsert({where:{id:1},create:{id:1,currentBankId:id},update:{currentBankId:id}}); return {ok:true};
  }
  @Post('banks/:id/members') async addMember(@Param('id') id:string,@Body() dto:BankMemberDto){
    return this.db.$transaction(async tx=>{
      const bank=await tx.bank.findUnique({where:{id}});if(!bank)throw new NotFoundException('词库不存在');
      if(sourceSnapshot(bank.name))throw new BadRequestException('来源快照保留原始成员，请使用自定义词库');
      if(!await tx.word.findUnique({where:{id:dto.wordId},select:{id:true}}))throw new NotFoundException('词汇不存在');
      await tx.bankWord.createMany({data:[{bankId:id,wordId:dto.wordId}],skipDuplicates:true});return {ok:true};
    });
  }
  @Delete('banks/:id/members/:wordId') async removeMember(@Param('id') id:string,@Param('wordId') wordId:string){
    return this.db.$transaction(async tx=>{
      const bank=await tx.bank.findUnique({where:{id}});if(!bank)throw new NotFoundException('词库不存在');
      if(sourceSnapshot(bank.name))throw new BadRequestException('来源快照保留原始成员，请使用自定义词库');
      await tx.bankWord.deleteMany({where:{bankId:id,wordId}});return {ok:true};
    });
  }
  @Get('banks/:id/sense-curation') async bankSenseCuration(@Param('id') id:string,@Query('offset') rawOffset?:string,@Query('limit') rawLimit?:string,@Query('q') rawQuery?:string,@Query('filter') rawFilter?:string){
    const offset=rawOffset===undefined?0:Number(rawOffset),limit=rawLimit===undefined?50:Number(rawLimit);
    const filter=parseCurationFilter(rawFilter);if(!filter)throw new BadRequestException('无效建卡筛选条件');
    if(rawOffset!==undefined&&(typeof rawOffset!=='string'||!Number.isInteger(offset)||offset<0||offset>100000))throw new BadRequestException('无效分页位置');
    if(rawLimit!==undefined&&(typeof rawLimit!=='string'||!Number.isInteger(limit)||limit<1||limit>100))throw new BadRequestException('每页最多 100 个词条');
    if(rawQuery!==undefined&&typeof rawQuery!=='string')throw new BadRequestException('搜索内容无效');
    const query=(rawQuery||'').trim();if(query.length>100)throw new BadRequestException('搜索内容过长');
    if(!await this.db.bank.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('词库不存在');
    const base:Prisma.BankWordWhereInput={bankId:id,word:curationWordWhere(filter,query)};
    const [total,wordsWithSenses,activeSenses,missingSenseExamples,missingSenses,missingPart,missingMeaning,missingPhonetic,missingExample,matchedTotal,items]=await Promise.all([
      this.db.bankWord.count({where:{bankId:id}}),
      this.db.bankWord.count({where:{bankId:id,word:{personalSenses:{some:{archivedAt:null}}}}}),
      this.db.wordSense.count({where:{archivedAt:null,word:{banks:{some:{bankId:id}}}}}),
      this.db.wordSense.count({where:{archivedAt:null,example:'',word:{banks:{some:{bankId:id}}}}}),
      this.db.bankWord.count({where:{bankId:id,word:{personalSenses:{none:{archivedAt:null}}}}}),
      this.db.bankWord.count({where:{bankId:id,word:{part:''}}}),
      this.db.bankWord.count({where:{bankId:id,word:{meaning:''}}}),
      this.db.bankWord.count({where:{bankId:id,word:{phonetic:''}}}),
      this.db.bankWord.count({where:{bankId:id,word:{example:''}}}),
      this.db.bankWord.count({where:base}),
      this.db.bankWord.findMany({where:base,orderBy:[{word:{text:'asc'}},{wordId:'asc'}],skip:offset,take:limit,select:{word:{select:{
        id:true,text:true,normalized:true,part:true,meaning:true,phonetic:true,example:true,mastery:true,
        personalSenses:{orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,part:true,meaning:true,example:true,archivedAt:true}},
        lexeme:{select:{
          profiles:{select:{headword:true,pos:true,cefr:true,sourceId:true,source:{select:{title:true,version:true,sourceUrl:true,attribution:true}}}},
          senses:{orderBy:[{meaning:'asc'},{id:'asc'}],select:{id:true,meaning:true,cefr:true,source:true,evidence:true,reviewedAt:true}}
        }}
      }}}})
    ]);
    const dictionaryRows=await this.db.dictionaryEntryReference.findMany({where:{normalized:{in:items.map(({word})=>word.normalized)}},orderBy:[{snapshot:{importedAt:'desc'}},{snapshotId:'asc'}],distinct:['normalized'],select:{normalized:true,translation:true,snapshotId:true}});
    const dictionaryByWord=new Map(dictionaryRows.map(row=>[row.normalized,dictionaryCurationCandidates(row.translation,row.snapshotId)]));
    return {bankId:id,offset,limit,filter,total,matchedTotal,wordsWithSenses,wordsWithoutSenses:total-wordsWithSenses,activeSenses,missingSenseExamples,missing:{part:missingPart,meaning:missingMeaning,phonetic:missingPhonetic,example:missingExample},items:items.map(({word})=>({word:{id:word.id,text:word.text,part:word.part,meaning:word.meaning,phonetic:word.phonetic,example:word.example,mastery:word.mastery},existingSenses:word.personalSenses,dictionaryCandidates:dictionaryByWord.get(word.normalized)||[], ...buildCurationReferences(word.normalized,word.lexeme?.profiles||[],word.lexeme?.senses||[])}))};
  }
  @Post('banks/:id/sense-curation/lookup') async lookupBankSenseCuration(@Param('id') id:string,@Body() dto:SenseCurationLookupDto){
    const texts=[...new Set(dto.words.map(word=>word.trim()).filter(Boolean))];
    if(!texts.length)throw new BadRequestException('至少提供一个词头');
    if(!await this.db.bank.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('词库不存在');
    const members=await this.db.bankWord.findMany({where:{bankId:id,word:{text:{in:texts}}},select:{word:{select:{id:true,text:true,personalSenses:{select:{part:true,meaning:true}}}}}});
    return {bankId:id,items:members.filter(({word})=>texts.includes(word.text)).map(({word})=>({wordId:word.id,text:word.text,existing:word.personalSenses}))};
  }
  @Post('banks/:id/sense-curation/preview') async previewBankSenseCuration(@Param('id') id:string,@Body() dto:SenseCurationDto){
    let items;try{items=normalizeCurationItems(dto.items)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'义项资料无效')}
    return this.db.$transaction(async tx=>{
      if(!await tx.bank.findUnique({where:{id},select:{id:true}}))throw new NotFoundException('词库不存在');
      const wordIds=[...new Set(items.map(x=>x.wordId))];
      const members=await tx.bankWord.findMany({where:{bankId:id,wordId:{in:wordIds}},select:{word:{select:{id:true,text:true,personalSenses:{select:{part:true,meaning:true,archivedAt:true}}}}}});
      if(members.length!==wordIds.length)throw new BadRequestException('部分词条不属于当前词库，请刷新后重试');
      const words=members.map(m=>m.word),byId=new Map(words.map(w=>[w.id,w.text]));
      if(dto.items.some(i=>i.expectedText!==undefined&&i.expectedText!==byId.get(i.wordId.trim())))throw new ConflictException('部分草稿的词条已改名，请定位词条并重新核对');
      return inspectCurationQuality(items,words);
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  }
  @Get('vocabulary/curation-history') async curationHistory(@Query('bankId') bankId?:string,@Query('page') rawPage?:string){
    const page=Number(rawPage??'1');if(!Number.isSafeInteger(page)||page<1||page>100000)throw new BadRequestException('页码无效');
    const where=bankId?{bankId}:{};
    return this.db.$transaction(async tx=>{
      const total=await tx.senseCurationBatch.count({where});
      const items=await tx.senseCurationBatch.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*20,take:20,select:{id:true,bankId:true,bankName:true,submitted:true,created:true,duplicates:true,updatedWords:true,createdAt:true,undoneAt:true}});
      return {total,page,items};
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  }
  @Get('vocabulary/curation-history/:batchId') async curationHistoryDetail(@Param('batchId') batchId:string){
    const batch=await this.db.senseCurationBatch.findUnique({where:{id:batchId}});
    if(!batch)throw new NotFoundException('建卡批次不存在');
    return batch;
  }
  private async curationUndoPlan(tx:Prisma.TransactionClient,batchId:string,lock:boolean){
    if(lock)await tx.$queryRaw`SELECT id FROM "SenseCurationBatch" WHERE id = ${batchId} FOR UPDATE`;
    const batch=await tx.senseCurationBatch.findUnique({where:{id:batchId}});
    if(!batch)throw new NotFoundException('建卡批次不存在');
    if(batch.undoneAt)throw new ConflictException('此批次已执行撤销');
    let items;try{items=undoItems(batch.items)}catch{throw new ConflictException('批次快照无效，禁止撤销')}
    if(items.length!==batch.created)throw new ConflictException('批次快照数量不一致');
    if(lock){
      for(const wordId of [...new Set(items.map(item=>item.wordId))].sort())await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${wordId} FOR UPDATE`;
      for(const id of items.map(item=>item.senseId).sort())await tx.$queryRaw`SELECT id FROM "WordSense" WHERE id = ${id} FOR UPDATE`;
    }
    const senses=await tx.wordSense.findMany({where:{id:{in:items.map(x=>x.senseId)}},include:{word:{select:{text:true}},_count:{select:{collocations:true,reviewLogs:true,quizItems:true}},examples:{select:{text:true,senseFingerprint:true,sourceKind:true,archivedAt:true}}}});
    return undoPlan(items,senses);
  }
  @Get('vocabulary/curation-history/:batchId/undo-preview') async curationUndoPreview(@Param('batchId') batchId:string){
    return this.db.$transaction(tx=>this.curationUndoPlan(tx,batchId,false),{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
  }
  @Post('vocabulary/curation-history/:batchId/undo') async curationUndo(@Param('batchId') batchId:string,@Body() dto:CurationUndoDto){
    return this.db.$transaction(async tx=>{
      const plan=await this.curationUndoPlan(tx,batchId,true);
      if(!plan.eligible.length||plan.token!==dto.token)throw new ConflictException('可撤销范围已变化，请重新预检');
      const at=new Date();
      const updated=await tx.wordSense.updateMany({where:{id:{in:plan.eligible},archivedAt:null,mastery:'NEW',reviewVersion:0,reviewDueAt:null,reviewLogs:{none:{}},quizItems:{none:{}},collocations:{none:{}}},data:{archivedAt:at,reviewVersion:{increment:1}}});
      if(updated.count!==plan.eligible.length)throw new ConflictException('义项状态已变化，本批未撤销');
      await tx.senseCurationBatch.update({where:{id:batchId},data:{undoneAt:at,undoneSenseIds:plan.eligible}});
      return {archived:updated.count,protected:plan.rows.length-updated.count};
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000});
  }
  @Post('banks/:id/sense-curation') async saveBankSenseCuration(@Param('id') id:string,@Body() dto:SenseCurationDto){
    let items;try{items=normalizeCurationItems(dto.items)}catch(e){throw new BadRequestException(e instanceof Error?e.message:'义项资料无效')}
    return this.db.$transaction(async tx=>{
      const bank=await tx.bank.findUnique({where:{id},select:{id:true,name:true}});if(!bank)throw new NotFoundException('词库不存在');
      const names=new Map<string,string>();
      const wordIds=[...new Set(items.map(x=>x.wordId))];
      const members=await tx.bankWord.findMany({where:{bankId:id,wordId:{in:wordIds}},select:{wordId:true}});
      if(members.length!==wordIds.length)throw new BadRequestException('部分词条不属于当前词库，请刷新后重试');
      // Serialize with edits and check cached word identity before writing any senses.
      for(const wordId of [...wordIds].sort()){
        await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${wordId} FOR UPDATE`;
        const word=await tx.word.findUnique({where:{id:wordId},select:{text:true}});
        if(!word||dto.items.some(item=>item.wordId.trim()===wordId&&item.expectedText!==undefined&&item.expectedText!==word.text))throw new ConflictException('部分草稿的词条已改名，请定位词条并重新核对');
        names.set(wordId,word.text);
      }
      const existing=await tx.wordSense.findMany({where:{wordId:{in:wordIds}},select:{wordId:true,part:true,meaning:true}});
      const pending=newCurationItems(items,existing);
      const created=pending.length?await tx.wordSense.createManyAndReturn({data:pending.map(x=>({wordId:x.wordId,part:x.part,meaning:x.meaning,example:x.example,fingerprint:x.fingerprint})),skipDuplicates:true,select:{id:true,wordId:true,fingerprint:true,example:true,updatedAt:true}}):[];
      for(const sense of created)await recordSenseExample(tx,sense.id,sense.fingerprint,sense.example,{sourceKind:'manual'});
      let updatedWords=0;
      const partChanges:{wordId:string;before:string;after:string}[]=[];
      for(const [wordId,parts] of groupCurationParts(pending.filter(item=>created.some(s=>s.wordId===item.wordId&&s.fingerprint===item.fingerprint)))){
        const current=await tx.word.findUnique({where:{id:wordId},select:{part:true}});
        if(!current)throw new ConflictException('词条已变化，请刷新后重试');
        const part=parts.reduce(mergeWordPartSummary,current.part);
        if(part===current.part)continue;
        const updated=await tx.word.updateMany({where:{id:wordId,part:current.part},data:{part}});
        if(updated.count!==1)throw new ConflictException('词条词性已被修改，本批义项未保存，请刷新后重试');
        updatedWords++;partChanges.push({wordId,before:current.part,after:part});
      }
      const duplicates=items.length-created.length;
      const batch=await tx.senseCurationBatch.create({data:{bankId:id,bankName:bank.name,submitted:items.length,created:created.length,duplicates,updatedWords,items:curationBatchItems(items,created,names),partChanges},select:{id:true}});
      return {created:created.length,duplicates,updatedWords,batchId:batch.id};
    },{timeout:60000});
  }
  @Post('banks/:id/words') async importWords(@Param('id') id:string,@Body() dto:ImportDto) {
    const unique = new Map<string,WordDto>();
    for (const w of dto.words) {const normalized=normalizeWord(w.text); if (!normalized) throw new BadRequestException('词汇不能为空'); if (!unique.has(normalized)) unique.set(normalized,w);}
    const bank=await this.db.bank.findUnique({where:{id}});if(!bank)throw new NotFoundException('词库不存在');
    return this.db.$transaction(async tx=>{
      if(sourceSnapshot(bank.name)){
        const members=await tx.bankWord.findMany({where:{bankId:id},select:{word:{select:{normalized:true}}}});
        const keys=new Set(members.map(m=>m.word.normalized));
        if([...unique.keys()].some(k=>!keys.has(k)))throw new BadRequestException('来源快照仅允许补充已有成员资料，请使用自定义词库添加新词');
      }
      const entries = [...unique.entries()];
      await registerLexemes(tx,entries.map(([,w])=>w));
      await tx.word.createMany({data:entries.map(([normalized,w])=>({lexemeKey:normalizeStoryTerm(w.text)||null,text:w.text.trim().replace(/\s+/gu,' '),normalized,meaning:w.meaning?.trim()||'',part:w.part?.trim()||'',phonetic:w.phonetic?.trim()||'',example:w.example?.trim()||''})),skipDuplicates:true});
      // Fill missing metadata only; preserve manually curated non-empty fields and mastery.
      for(const [normalized,w] of entries){
        for(const [field,value] of [['part',w.part],['phonetic',w.phonetic]] as const){
          if(value?.trim())await tx.word.updateMany({where:{normalized,[field]:''},data:{[field]:value.trim()}});
        }
      }
      const words=await tx.word.findMany({where:{normalized:{in:entries.map(([key])=>key)}},select:{id:true}});
      const result=await tx.bankWord.createMany({data:words.map(word=>({bankId:id,wordId:word.id})),skipDuplicates:true});
      return {added:result.count,duplicates:dto.words.length-unique.size,existing:unique.size-result.count};
    },{timeout:60000});
  }
  @Post('legacy/preview') async previewLegacy(@Body() payload: unknown) {
    const data=parseLegacy(payload); const existingWords=await this.db.word.findMany({where:{normalized:{in:data.words.map(w=>w.normalized)}},select:{normalized:true}});
    const existingBanks=await this.db.bank.findMany({where:{nameKey:{in:data.banks.map(b=>b.nameKey)}},select:{nameKey:true}});
    const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    return {words:data.words.length,banks:data.banks.length,existingWords:existingWords.length,existingBanks:existingBanks.length,hasReading:data.hasReading,alreadyImported:!!(await this.db.legacyBackup.findUnique({where:{digest}}))};
  }
  @Post('legacy/import') async importLegacy(@Body() payload: unknown) {
    const data=parseLegacy(payload);const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    return this.db.$transaction(async tx=>{
      if(await tx.legacyBackup.findUnique({where:{digest}}))throw new BadRequestException('这份备份已经导入过');
      await tx.legacyBackup.create({data:{digest,payload:payload as Prisma.InputJsonValue}});
      let createdWords=0,createdBanks=0,addedLinks=0;
      for(let i=0;i<data.words.length;i+=1000){let batch=data.words.slice(i,i+1000);await registerLexemes(tx,batch);let result=await tx.word.createMany({data:batch.map(w=>({...w,lexemeKey:normalizeStoryTerm(w.text)||null})),skipDuplicates:true});createdWords+=result.count;}
      const words=await tx.word.findMany({where:{normalized:{in:data.words.map(w=>w.normalized)}},select:{id:true,normalized:true}});const wordIds=new Map(words.map(w=>[w.normalized,w.id]));let selectedId:string|null=null;
      for(const b of data.banks){let existing=await tx.bank.findUnique({where:{nameKey:b.nameKey}});if(!existing){await tx.bank.createMany({data:[{name:b.name,nameKey:b.nameKey}],skipDuplicates:true});existing=await tx.bank.findUniqueOrThrow({where:{nameKey:b.nameKey}});createdBanks++;}if(b.sourceId===data.currentBankId)selectedId=existing.id;
        for(let i=0;i<b.words.length;i+=1000){const batch=b.words.slice(i,i+1000).map(key=>({bankId:existing!.id,wordId:wordIds.get(key)!}));if(batch.length)addedLinks+=(await tx.bankWord.createMany({data:batch,skipDuplicates:true})).count;}}
      if(selectedId){const settings=await tx.appSetting.findUnique({where:{id:1}});if(!settings?.currentBankId)await tx.appSetting.upsert({where:{id:1},create:{id:1,currentBankId:selectedId},update:{currentBankId:selectedId}})}
      return {createdWords,createdBanks,addedLinks,archived:true};
    },{timeout:120000});
  }
  @Get('legacy/backups') async legacyBackups(){return this.db.legacyBackup.findMany({select:{id:true,importedAt:true},orderBy:{importedAt:'desc'}})}
  @Get('legacy/history') async legacyHistory(){const history=await this.db.legacyLearningHistory.findUnique({where:{id:1},select:{backupId:true,restoredAt:true}});return {history};}
  @Post('legacy/backups/:id/restore-history') async restoreLegacyHistory(@Param('id') id:string) {
    const backup=await this.db.legacyBackup.findUnique({where:{id}});if(!backup)throw new NotFoundException('备份不存在');
    const parsed=parseLegacy(backup.payload), history=parseLearningHistory(backup.payload);
    try{return await this.db.$transaction(async tx=>{
      const existing=await tx.legacyLearningHistory.findUnique({where:{id:1}});
      if(existing){if(existing.backupId===id)return {alreadyRestored:true,schedules:0,missions:0,journey:0};throw new BadRequestException('已恢复过另一份历史汇总，为避免重复累计，请保留当前记录');}
      const wordIds=new Map<string,string>();
      for(let i=0;i<parsed.words.length;i+=1000){
        const words=await tx.word.findMany({where:{normalized:{in:parsed.words.slice(i,i+1000).map(w=>w.normalized)}},select:{id:true,normalized:true}});
        for(const word of words)wordIds.set(word.normalized,word.id);
      }
      const schedules=history.reviews.flatMap(({normalized,...rest})=>{const wordId=wordIds.get(normalized);return wordId?[{wordId,...rest}]:[];});
      const missions=history.missions.flatMap(({normalized,answer})=>{const wordId=wordIds.get(normalized);return wordId?[{wordId,answer}]:[];});
      const mistakes=[...new Set(history.mistakes.flatMap(key=>{const id=wordIds.get(key);return id?[id]:[];}))];
      const evidence=legacyHistoryEvidence(history);
      const hasSummary=evidence.summary||mistakes.length>0;
      const emptyMessage='这份备份没有可补入的学习历史，词汇和原始备份已保留。请换一份包含学习记录的备份。';
      if(!hasSummary&&!schedules.length&&!missions.length&&!evidence.journey)throw new BadRequestException(emptyMessage);
      let scheduleCount=0,missionCount=0;
      for(let i=0;i<schedules.length;i+=1000)scheduleCount+=(await tx.reviewSchedule.createMany({data:schedules.slice(i,i+1000),skipDuplicates:true})).count;
      for(let i=0;i<missions.length;i+=1000)missionCount+=(await tx.missionAnswer.createMany({data:missions.slice(i,i+1000),skipDuplicates:true})).count;
      const journey=evidence.journey?await tx.learningJourney.createMany({data:[{id:1,...history.journey}],skipDuplicates:true}):{count:0};
      // A newer record may already occupy every target. Do not consume the one restore in that case.
      if(!hasSummary&&!scheduleCount&&!missionCount&&!journey.count){
        // A concurrent restore may have committed while skipDuplicates waited on the same records.
        const winner=await tx.legacyLearningHistory.findUnique({where:{id:1},select:{backupId:true}});
        if(!winner)throw new BadRequestException(emptyMessage);
        if(winner.backupId===id)return {alreadyRestored:true,schedules:0,missions:0,journey:0};
        throw new BadRequestException('历史恢复状态已变化，请刷新后查看');
      }
      // The singleton prevents counting overlapping backup snapshots twice.
      await tx.legacyLearningHistory.create({data:{id:1,backupId:id,practiceCompleted:history.completed,practiceCorrect:history.correct,chatCount:history.chats,mistakes,daily:history.daily}});
      return {alreadyRestored:false,schedules:scheduleCount,missions:missionCount,journey:journey.count};
    },{timeout:120000});}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('历史恢复状态已变化，请刷新后查看');throw e;}
  }
  @Get('legacy/backups/:id') async downloadLegacy(@Param('id') id:string,@Res({passthrough:true}) response:Response){const backup=await this.db.legacyBackup.findUnique({where:{id}});if(!backup)throw new NotFoundException('备份不存在');response.setHeader('Content-Disposition','attachment; filename="lingolife-original-backup.json"');return backup.payload}
  @Get('words/:id/mission') async missionGet(@Param('id') id:string) { return await this.db.missionAnswer.findUnique({where:{wordId:id}}) || {wordId:id,answer:''}; }
  @Post('words/:id/mission') async missionSave(@Param('id') id:string,@Body() dto:MissionDto) { return this.db.$transaction(async tx=>{const word=await tx.word.findUnique({where:{id}});if(!word)throw new NotFoundException('词汇不存在');await tx.missionAnswer.upsert({where:{wordId:id},create:{wordId:id,answer:dto.answer},update:{answer:dto.answer}});await tx.word.update({where:{id},data:{mastery:dto.mastery}});return {ok:true};}); }
  // Called after locking Word FOR UPDATE. Only deletion is blocked by ordinary bank membership.
  private async checkWordHistory(tx:Prisma.TransactionClient,id:string){
    const word=await tx.word.findUnique({where:{id},include:{_count:{select:{banks:true,attempts:true,encounters:true,readingCaptures:true,personalSenses:true,mediaCaptures:true,breadthDecisions:true,knownImportEntries:true}},reviewSchedule:true,missionAnswer:true,breadthState:true}});
    if(!word)throw new NotFoundException('词汇不存在');
    const legacy=await tx.legacyLearningHistory.findUnique({where:{id:1},select:{mistakes:true}});
    return {word,legacyMistake:Array.isArray(legacy?.mistakes)&&legacy.mistakes.includes(id)};
  }
  @Patch('words/:id') async editWord(@Param('id') id:string,@Body() dto:EditWordDto) {
    try{return await this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${id} FOR UPDATE`;
      const word=await tx.word.findUnique({where:{id},include:{banks:{include:{bank:true}}}});if(!word)throw new NotFoundException('词汇不存在');
      const text=dto.spelling===undefined?word.text:dto.spelling.trim().replace(/\s+/gu,' '),normalized=normalizeWord(text);
      if(!normalized)throw new BadRequestException('词汇不能为空');
      if(normalized!==word.normalized&&word.banks.some(b=>sourceSnapshot(b.bank.name)))throw new BadRequestException('来源快照的原始词形受保护，可编辑词性和释义');
      if(normalized!==word.normalized){
        const {word:linked,legacyMistake}=await this.checkWordHistory(tx,id);
        if(linked._count.personalSenses)throw new BadRequestException('该词已有个人义项，请保留原词形并另建词条');
        if(!canChangeWordIdentity(linked,legacyMistake))throw new BadRequestException('该词已有星级或学习记录，不能改成另一个词。请保留原词条并新增词汇。');
      }
      if(text!==word.text){await registerLexemes(tx,[{text}]);}
      return tx.word.update({where:{id},data:{text,normalized,...(text!==word.text?{lexemeKey:normalizeStoryTerm(text)||null}:{}),meaning:dto.meaning.trim(),part:dto.part.trim(),phonetic:dto.phonetic.trim(),example:dto.example.trim()}});
    })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('同名词汇已存在');if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2025')throw new NotFoundException('词汇不存在');throw e;}
  }
  @Delete('words/:id') async deleteWord(@Param('id') id:string){
    // Lock the parent before checking dependent records; concurrent FK inserts cannot race a cascade.
    return this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${id} FOR UPDATE`;
      const {word,legacyMistake}=await this.checkWordHistory(tx,id);
      if(!canDeleteWord(word,legacyMistake))throw new BadRequestException('该词仍关联词库、个人义项或学习历史，暂不可全局删除；可先移出自定义词库');
      await tx.word.delete({where:{id}});return {ok:true};
    });
  }
  @Patch('words/:id/mastery') async mastery(@Param('id') id:string,@Body() dto:MasteryDto) {
    try {return await this.db.word.update({where:{id},data:{mastery:dto.mastery}})} catch(e) {if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2025')throw new NotFoundException('词汇不存在');throw e;}
  }
}

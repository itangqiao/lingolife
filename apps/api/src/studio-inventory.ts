import {Prisma,type PrismaClient} from '@prisma/client';
import {trainingCatalog} from './studio-training';
import {studioAssetRegistry,validateStudioAssetRegistry} from './studio-asset-registry';

// Counts are per entity, never additive: relationships, revisions and subsets overlap.
export async function studioInventory(db:PrismaClient){
 const counts=await db.$transaction([
  db.bank.count(),
  db.bankWord.count(),
  db.word.count(),
  db.lexeme.count(),
  db.lexemeSense.count(),
  db.wordSense.count(),
  db.wordSenseExample.count(),
  db.wordSenseCollocation.count(),
  db.wordFamily.count(),
  db.wordFamilyMember.count(),
  db.lexemePronunciation.count(),
  db.storyChapter.count(),
  db.storyRevision.count(),
  db.storyRoleScenario.count(),
  db.storyWorldCharacter.count(),
  db.storyWorldEvent.count(),
  db.storyLifePlace.count(),
  db.storyLifeActivity.count(),
  db.storyLifeAction.count(),
  db.storyListeningLesson.count(),
  db.readingDocument.count(),
  db.studioReadingPublication.count(),
  db.studioExerciseRevision.count(),
  db.storyAsset.count(),
  db.studioMediaMetadata.count(),
  db.senseCurationBatch.count(),
 ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 const definitions=[{"id":"banks","label":"目标词库"},{"id":"bankWords","label":"词库成员关系"},{"id":"words","label":"个人词头"},{"id":"lexemes","label":"共享词头"},{"id":"lexemeSenses","label":"共享义项"},{"id":"wordSenses","label":"个人义项（含归档）"},{"id":"examples","label":"个人例句"},{"id":"collocations","label":"个人搭配"},{"id":"families","label":"词族"},{"id":"familyMembers","label":"词族成员"},{"id":"pronunciations","label":"词典发音"},{"id":"storyChapters","label":"故事章节"},{"id":"storyRevisions","label":"故事修订（含历史）"},{"id":"roleScenarios","label":"角色对话情景"},{"id":"characters","label":"世界角色"},{"id":"worldEvents","label":"世界事件"},{"id":"places","label":"生活地点"},{"id":"activities","label":"生活活动"},{"id":"actions","label":"生活行动记录（学习历史）"},{"id":"listening","label":"听力课程"},{"id":"readingDocuments","label":"阅读文档"},{"id":"studioReadings","label":"CMS 发布阅读（文档子集）"},{"id":"exerciseRevisions","label":"自制练习修订（含历史）"},{"id":"storyAssets","label":"故事素材记录"},{"id":"mediaMetadata","label":"素材元数据记录"},{"id":"cardBatches","label":"建卡操作批次（撤销历史）"}];
 return {asOf:new Date().toISOString(),registrySummary:validateStudioAssetRegistry(),registry:studioAssetRegistry,database:definitions.map((row,i)=>({...row,total:counts[i]})),fixedTraining:trainingCatalog().modules.map(m=>({id:m.id,label:m.label,total:m.total}))};
}

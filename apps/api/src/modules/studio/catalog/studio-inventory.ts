import {Prisma,type PrismaClient} from '@prisma/client';
import {trainingCatalog} from '../studio-training';
import {studioAssetRegistry,validateStudioAssetRegistry} from '../media/studio-asset-registry';
import {readingPassages} from '../../reading/materials/reading-lab-content';
import {topicUnits} from '../../immersion/topic-vocabulary-content';
import {spiralCafeUnits} from '../../practice/spiral-cafe-content';
import {lifeEvents} from '../../immersion/life-event-data';
import {formationLessons} from '../../vocabulary/words/word-formation';
import {transferRules} from '../../collocations/collocation-error-transfer-content';
import {coreReadingUnits} from '../../reading/materials/core-reading-content';
import {adaptiveReadingUnits} from '../../reading/plans/adaptive-reading-content';
import {widerLevelUnits} from '../../immersion/wider-level-content';
import {transferQuestions} from '../../core/core-transfer-content';
import {scanStoryMedia} from '../media/studio-media';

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
  db.personalSentence.count(),
  db.vocabularyProfileSource.count(),
  db.lexemeProfile.count(),
  db.lexemeFrequency.count(),
  db.lexemeCorpusCollocation.count(),
  db.dictionaryImportSnapshot.count(),
 ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 const definitions=[{"id":"banks","label":"目标词库"},{"id":"bankWords","label":"词库成员关系"},{"id":"words","label":"个人词头"},{"id":"lexemes","label":"共享词头"},{"id":"lexemeSenses","label":"共享义项"},{"id":"wordSenses","label":"个人义项（含归档）"},{"id":"examples","label":"个人例句"},{"id":"collocations","label":"个人搭配"},{"id":"families","label":"词族"},{"id":"familyMembers","label":"词族成员"},{"id":"pronunciations","label":"词典发音"},{"id":"storyChapters","label":"故事章节"},{"id":"storyRevisions","label":"故事修订（含历史）"},{"id":"roleScenarios","label":"角色对话情景"},{"id":"characters","label":"世界角色"},{"id":"worldEvents","label":"世界事件"},{"id":"places","label":"生活地点"},{"id":"activities","label":"生活活动"},{"id":"actions","label":"生活行动记录（学习历史）"},{"id":"listening","label":"听力课程"},{"id":"readingDocuments","label":"阅读文档"},{"id":"studioReadings","label":"CMS 发布阅读（文档子集）"},{"id":"exerciseRevisions","label":"自制练习修订（含历史）"},{"id":"storyAssets","label":"故事素材记录"},{"id":"mediaMetadata","label":"素材元数据记录"},{"id":"cardBatches","label":"建卡操作批次（撤销历史）"},{"id":"personalSentences","label":"个人造句"},{"id":"profileSources","label":"词汇等级来源"},{"id":"profiles","label":"词汇等级词条"},{"id":"frequencies","label":"词频记录"},{"id":"corpusCollocations","label":"语料搭配记录"},{"id":"dictionarySnapshots","label":"词典导入快照"}];
 const mediaScan=await scanStoryMedia();
 const media=[{id:'storyMediaFiles',label:'项目媒体文件',total:mediaScan.files.length,note:mediaScan.notice}];
 const fixedContent=[
  {id:'readingPassages',label:'固定分级阅读篇章',total:readingPassages.length,note:'与主题单元中的阅读材料存在重叠，不与主题单元数量相加。'},
  {id:'readingQuestions',label:'固定分级阅读理解题',total:readingPassages.reduce((n,p)=>n+p.questions.length,0),note:'题目随篇章稳定 ID 与 digest 管理。'},
  {id:'topicUnits',label:'主题词汇单元',total:topicUnits.length},
  {id:'spiralCafeUnits',label:'螺旋咖啡课程单元',total:spiralCafeUnits.length},
  {id:'lifeEvents',label:'人生事件',total:lifeEvents.length},
  {id:'formationLessons',label:'构词课程',total:formationLessons.length},
  {id:'transferRules',label:'搭配纠错迁移规则',total:transferRules.length},
  {id:'transferQuestions',label:'核心表达迁移练习题',total:transferQuestions.length},
  {id:'coreReadingUnits',label:'核心阅读单元',total:coreReadingUnits.length},
  {id:'adaptiveReadingUnits',label:'自适应阅读单元',total:adaptiveReadingUnits.length,note:'基于核心阅读及关系节点派生，存在引用重叠，不与核心阅读单元相加。'},
  {id:'widerLevelUnits',label:'A1–C2 拓展等级课程单元',total:widerLevelUnits.length},
 ];
 return {asOf:new Date().toISOString(),registrySummary:validateStudioAssetRegistry(),registry:studioAssetRegistry,database:definitions.map((row,i)=>({...row,total:counts[i]})),fixedContent,fixedTraining:trainingCatalog().modules.map(m=>({id:m.id,label:m.label,total:m.total})),media,mediaScanComplete:mediaScan.complete};
}

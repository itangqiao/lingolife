import {Prisma,type PrismaClient} from '@prisma/client';
import {trainingCatalog} from './studio-training';
import {studioAssetRegistry,validateStudioAssetRegistry} from './studio-asset-registry';
import {readingPassages} from './reading-lab-content';
import {topicUnits} from './topic-vocabulary-content';
import {spiralCafeUnits} from './spiral-cafe-content';
import {lifeEvents} from './life-event-data';
import {formationLessons} from './word-formation';
import {transferRules} from './collocation-error-transfer-content';
import {coreReadingUnits} from './core-reading-content';
import {adaptiveReadingUnits} from './adaptive-reading-content';
import {widerLevelUnits} from './wider-level-content';
import {examCompositionTaskCount} from './collocation-exam-composition-content';
import {scanStoryMedia} from './studio-media';

// Counts are per entity, never additive: relationships, revisions and subsets overlap.
export async function studioInventory(db:PrismaClient){
 const counts=await db.$transaction([
  db.bank.count(),
  db.bankWord.count(),
  db.word.count(),
  db.lexeme.count(),
  db.lexemeSense.count(),
  db.dictionaryEntryReference.count(),
  db.wordSense.count(),
  db.wordSenseExample.count(),
  db.wordSenseCollocation.count(),
  db.wordSenseCollocationRevision.count(),
  db.wordFamily.count(),
  db.wordFamilyMember.count(),
  db.lexemePronunciation.count(),
  db.storySeason.count(),
  db.storyVolume.count(),
  db.storyChapter.count(),
  db.storyRevision.count(),
  db.storyRevisionTarget.count(),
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
  db.studioLibraryRevision.count(),
  db.personalSentence.count(),
  db.vocabularyProfileSource.count(),
  db.lexemeProfile.count(),
  db.lexemeFrequency.count(),
  db.lexemeCorpusCollocation.count(),
  db.dictionaryImportSnapshot.count(),
 ],{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 const definitions=[{"id":"banks","label":"目标词库"},{"id":"bankWords","label":"词库成员关系"},{"id":"words","label":"个人词头"},{"id":"lexemes","label":"共享词头"},{"id":"lexemeSenses","label":"共享义项"},{"id":"dictionaryReferences","label":"共享词典来源映射"},{"id":"wordSenses","label":"个人义项（含归档）"},{"id":"examples","label":"个人例句"},{"id":"collocations","label":"个人搭配"},{"id":"collocationRevisions","label":"个人搭配修订历史"},{"id":"families","label":"词族"},{"id":"familyMembers","label":"词族成员"},{"id":"pronunciations","label":"词典发音"},{"id":"storySeasons","label":"故事季"},{"id":"storyVolumes","label":"故事卷"},{"id":"storyChapters","label":"故事章节"},{"id":"storyRevisions","label":"故事修订（含历史）"},{"id":"storyRevisionTargets","label":"故事版本目标词关系"},{"id":"roleScenarios","label":"角色对话情景"},{"id":"characters","label":"世界角色"},{"id":"worldEvents","label":"世界事件"},{"id":"places","label":"生活地点"},{"id":"activities","label":"生活活动"},{"id":"actions","label":"生活行动记录（学习历史）"},{"id":"listening","label":"听力课程"},{"id":"readingDocuments","label":"阅读文档"},{"id":"studioReadings","label":"CMS 发布阅读（文档子集）"},{"id":"exerciseRevisions","label":"自制练习修订（含历史）"},{"id":"storyAssets","label":"故事素材记录"},{"id":"mediaMetadata","label":"素材元数据记录"},{"id":"cardBatches","label":"建卡操作批次（撤销历史）"},{"id":"librarySnapshots","label":"AI 创作资料库快照"},{"id":"personalSentences","label":"个人造句"},{"id":"profileSources","label":"词汇等级来源"},{"id":"profiles","label":"词汇等级词条"},{"id":"frequencies","label":"词频记录"},{"id":"corpusCollocations","label":"语料搭配记录"},{"id":"dictionarySnapshots","label":"词典导入快照"}];
 const fixedContent=[
  {id:'readingPassages',label:'固定分级阅读篇章',total:readingPassages.length,note:'与主题单元中的阅读材料存在重叠，不与主题单元数量相加。'},
  {id:'readingQuestions',label:'固定分级阅读理解题',total:readingPassages.reduce((n,p)=>n+p.questions.length,0),note:'题目随篇章稳定 ID 与 digest 管理。'},
  {id:'topicUnits',label:'主题与核心课程单元',total:topicUnits.length,note:'包含核心阅读、扩展阅读、宽等级和螺旋咖啡单元；各子类不重复相加。'},
  {id:'topicItems',label:'主题课程词汇与表达项',total:topicUnits.reduce((n,u)=>n+u.items.length,0),note:'主题单元的子记录，不与单元数相加。'},
  {id:'topicReadingParagraphs',label:'主题课程阅读段落',total:topicUnits.reduce((n,u)=>n+(u.series?.reading.length??0),0),note:'嵌套在主题单元内。'},
  {id:'topicArgumentQuestions',label:'主题阅读论证题',total:topicUnits.reduce((n,u)=>n+(u.argument?.questions.length??0),0),note:'由 gradedReadingLabs 关联；部分题目也进入固定训练目录。'},
  {id:'coreReadingUnits',label:'核心主题阅读单元',total:coreReadingUnits.length,note:'主题课程单元的子集。'},
  {id:'adaptiveReadingUnits',label:'自适应阅读单元',total:adaptiveReadingUnits.length,note:'主题课程单元的子集。'},
  {id:'widerLevelUnits',label:'宽等级扩展单元',total:widerLevelUnits.length,note:'主题课程单元的子集。'},
  {id:'spiralCafeUnits',label:'螺旋咖啡课程单元',total:spiralCafeUnits.length,note:'主题课程单元的子集。'},
  {id:'lifeEvents',label:'人生事件',total:lifeEvents.length},
  {id:'formationLessons',label:'构词课程',total:formationLessons.length},
  {id:'transferRules',label:'搭配纠错迁移规则',total:transferRules.length},
  {id:'transferRuleQuestions',label:'搭配纠错迁移练习题',total:transferRules.reduce((n,r)=>n+r.questions.length,0),note:'迁移规则的子题目。'},
  {id:'examCompositionTasks',label:'考试口语与写作任务',total:examCompositionTaskCount,note:'按课程单元与任务模式定义的静态任务。'}
 ];
 const mediaScan=await scanStoryMedia();
 const scanNote=mediaScan.complete?'扫描完整（目录深度上限 12、最多 10,000 个目录项）。':mediaScan.notice;
 const filesystem=[
  {id:'storyMediaFiles',label:'故事媒体文件',total:mediaScan.files.length,note:scanNote},
  {id:'storyMediaImages',label:'故事图片文件',total:mediaScan.files.filter(f=>f.kind==='image').length,note:scanNote},
  {id:'storyMediaGifs',label:'故事动图文件',total:mediaScan.files.filter(f=>f.kind==='gif').length,note:scanNote},
  {id:'storyMediaVideos',label:'故事视频文件',total:mediaScan.files.filter(f=>f.kind==='video').length,note:scanNote},
  {id:'storyMediaAudio',label:'故事音频文件',total:mediaScan.files.filter(f=>f.kind==='audio').length,note:scanNote},
  {id:'storyMediaSubtitles',label:'故事字幕文件',total:mediaScan.files.filter(f=>f.kind==='subtitle').length,note:scanNote}
 ];
 return {asOf:new Date().toISOString(),registrySummary:validateStudioAssetRegistry(),registry:studioAssetRegistry,database:definitions.map((row,i)=>({...row,total:counts[i]})),fixedContent,fixedTraining:trainingCatalog().modules.map(m=>({id:m.id,label:m.label,total:m.total})),filesystem};
}

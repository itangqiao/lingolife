export type StudioAssetScope='curriculum'|'reference'|'learner-authored'|'media';
export type StudioAssetStorage='postgres'|'typescript'|'filesystem'|'local-storage'|'csv'|'mixed';
export type StudioAssetStatus='cms-managed'|'partially-managed'|'code-managed'|'database-unmanaged'|'metadata-only'|'local-only'|'managed-outside-cms';
export type StudioAssetPriority='P0'|'P1'|'P2';
export type StudioAssetCountSource={collection:'database'|'fixedContent'|'fixedTraining'|'filesystem'|'frontendStatic'|'browserLocal';id:string};

export type StudioAssetDefinition={
 id:string;
 label:string;
 scope:StudioAssetScope;
 storage:StudioAssetStorage;
 status:StudioAssetStatus;
 priority:StudioAssetPriority;
 sourceFiles:readonly string[];
 databaseModels:readonly string[];
 relatedHistoryModels?:readonly string[];
 countSources?:readonly StudioAssetCountSource[];
 consumers:readonly string[];
 currentEntry:string;
 currentCapabilities:readonly string[];
 gaps:readonly string[];
 historyPolicy:string;
};

export const studioAssetRegistry:readonly StudioAssetDefinition[]=[
 {
  id:'personal-vocabulary',label:'个人词汇与目标词库',scope:'learner-authored',storage:'postgres',status:'partially-managed',priority:'P1',
  sourceFiles:['apps/api/src/routes.ts','apps/web/src/WordsPanel.vue','apps/web/src/BanksPanel.vue','apps/web/src/ContentStudioBanks.vue','apps/web/src/ContentStudioContexts.vue'],
  databaseModels:['Word','Bank','BankWord','WordSense','WordSenseExample','WordSenseCollocation'],countSources:[{collection:'database',id:'banks'},{collection:'database',id:'bankWords'},{collection:'database',id:'words'},{collection:'database',id:'wordSenses'},{collection:'database',id:'examples'},{collection:'database',id:'collocations'},{collection:'database',id:'collocationRevisions'}],
  consumers:['个人词汇','目标词库','词汇练习','阅读与媒体查词'],
  currentEntry:'个人词汇/目标词库页面；CMS 词库、词典和搭配例句页面',
  currentCapabilities:['词库创建与选择','词汇导入','词条与义项维护','例句和搭配维护','批量建卡','建卡批次撤销'],
  gaps:['个人义项缺少统一的不可变内容版本历史','CMS 目录未将每个词头/义项作为可独立检索资产'],
  historyPolicy:'掌握度、复习卡、作答和查词历史独立保存；内容修订不得重写学习记录。'
 },
 {
  id:'shared-lexicon',label:'共享词典与 CEFR 参考义项',scope:'reference',storage:'postgres',status:'partially-managed',priority:'P1',
  sourceFiles:['apps/api/src/shared-lexicon.ts','apps/api/src/vocabulary-profile-import.ts','apps/api/src/frequency-wordlist-import.ts','apps/api/src/ecdict-import.ts'],
  databaseModels:['Lexeme','LexemeSense','VocabularyProfileSource','LexemeProfile','LexemePronunciation','LexemeFrequency','DictionaryImportSnapshot','DictionaryEntryReference'],countSources:[{collection:'database',id:'lexemes'},{collection:'database',id:'lexemeSenses'},{collection:'database',id:'pronunciations'},{collection:'database',id:'profileSources'},{collection:'database',id:'profiles'},{collection:'database',id:'frequencies'},{collection:'database',id:'corpusCollocations'},{collection:'database',id:'dictionarySnapshots'},{collection:'database',id:'dictionaryReferences'}],
  consumers:['CMS 词典','个人词条关联','词汇等级与覆盖分析','阅读难度扫描'],
  currentEntry:'CMS 共享词典审核；独立 CLI/导入流程',
  currentCapabilities:['共享义项来源审核','CEFR 词表导入','词典与词频导入','个人词条关联'],
  gaps:['导入来源、授权、版本和差异分散在多个导入器','参考资料缺少统一资产详情与恢复入口'],
  historyPolicy:'保留来源快照与既有义项关联；禁止按拼写自动合并个人义项。'
 },
 {
  id:'story-chapters',label:'主线故事章节与版本',scope:'curriculum',storage:'postgres',status:'cms-managed',priority:'P2',
  sourceFiles:['apps/api/src/story-cms.ts','apps/api/src/story-import.ts','apps/api/src/story-store.ts','apps/web/src/StoryCmsPanel.vue','docs/story-content-database.md'],
  databaseModels:['StorySeason','StoryVolume','StoryChapter','StoryRevision','StoryRevisionTarget','StudioStoryReview','StudioStoryReviewEvent'],countSources:[{collection:'database',id:'storyChapters'},{collection:'database',id:'storyRevisions'},{collection:'database',id:'storySeasons'},{collection:'database',id:'storyVolumes'},{collection:'database',id:'storyRevisionTargets'}],
  consumers:['故事阅读','故事角色对话','世界事件','听力课程','故事进度'],
  currentEntry:'CMS 故事编辑、版本与发布；story:import / story:export',
  currentCapabilities:['草稿保存','导入预演','结构校验','审核状态','版本比较','人工发布','历史版本读取','导入导出'],
  gaps:['季/卷标签等部分元数据仍有维护限制','全局资产目录尚未统一展示全部关联内容'],
  historyPolicy:'发布修订不可变；完成记录按 revisionId 读取历史版本。'
 },
 {
  id:'cms-reading',label:'CMS 生产的阅读文档',scope:'curriculum',storage:'postgres',status:'cms-managed',priority:'P2',
  sourceFiles:['apps/api/src/story-cms.ts','apps/api/src/studio-reading-candidate.ts','apps/web/src/StudioReadingEditor.vue','apps/web/src/StudioContentCatalog.vue'],
  databaseModels:['ReadingDocument','StudioReadingPublication'],relatedHistoryModels:['StudioReadingAttempt'],countSources:[{collection:'database',id:'readingDocuments'},{collection:'database',id:'studioReadings'}],
  consumers:['阅读材料库','阅读器','阅读成绩历史'],
  currentEntry:'CMS 阅读候选编辑、质量预检与发布',
  currentCapabilities:['候选编辑','结构校验','媒体检查','人工发布','发布版本保留','答题历史'],
  gaps:['普通阅读发布与固定阅读训练 Lab 的 schema/消费者尚未统一'],
  historyPolicy:'发布内容按 assetId/digest 版本化；阅读尝试绑定已发布版本。'
 },
 {
  id:'reading-lab-fixed',label:'固定分级阅读训练',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/reading-lab-content.ts','apps/api/src/reading-lab.ts','apps/api/src/reading-content-audit.ts','docs/graded-reading-content-migration.md'],
  databaseModels:[],relatedHistoryModels:['ReadingLabSession'],countSources:[{collection:'fixedContent',id:'readingPassages'},{collection:'fixedContent',id:'readingQuestions'}],
  consumers:['分级阅读目录','开始/恢复阅读','查词','评分','首次测评','阅读成长统计'],
  currentEntry:'源码维护；reading:audit 只读快照与身份检查',
  currentCapabilities:['稳定篇章 ID','内容 digest','题目 ID','历史会话身份审计','CI 结构校验'],
  gaps:['没有 CMS 内容编辑/审核/发布入口','运行时仍依赖固定 TypeScript 内容'],
  historyPolicy:'必须保留 passageId + passageDigest + level、精确 JSON 序列化、题目 ID 和评分语义；旧会话继续解析旧版本。'
 },
 {
  id:'topic-courses',label:'主题词汇、主题阅读与螺旋咖啡课程',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/topic-vocabulary-content.ts','apps/api/src/core-reading-content.ts','apps/api/src/core-reading-expansion.ts','apps/api/src/core-theme-content.ts','apps/api/src/core-consensus-content.ts','apps/api/src/core-consensus-advanced.ts','apps/api/src/core-consensus-final.ts','apps/api/src/adaptive-reading-content.ts','apps/api/src/core-relations.ts','apps/api/src/wider-level-content.ts','apps/api/src/spiral-cafe-content.ts','apps/api/src/graded-reading-questions.ts','apps/api/src/topic-vocabulary.ts','apps/api/src/argument-reading-route.ts','apps/api/src/collocation-exam-composition-content.ts'],
  databaseModels:[],relatedHistoryModels:['TopicVocabularyAttempt','SpiralGrammarAttempt','CoreReadingSignal','CoreReadingCapture'],countSources:[{collection:'fixedContent',id:'topicUnits'},{collection:'fixedContent',id:'topicItems'},{collection:'fixedContent',id:'topicReadingParagraphs'},{collection:'fixedContent',id:'topicArgumentQuestions'},{collection:'fixedContent',id:'coreReadingUnits'},{collection:'fixedContent',id:'adaptiveReadingUnits'},{collection:'fixedContent',id:'widerLevelUnits'},{collection:'fixedContent',id:'spiralCafeUnits'}],
  consumers:['故事主题课程','主题词汇练习','主题阅读','螺旋语法','学习成长统计'],
  currentEntry:'学习页面只读课程；修改源文件并提交软件版本',
  currentCapabilities:['稳定课程/题目 ID','学习作答记录','CEFR 目标等级标注'],
  gaps:['没有 CMS 编辑、批量修改、审核、发布和内容版本','学习记录与课程内容的版本边界需要固定'],
  historyPolicy:'TopicVocabularyAttempt 等仅为学习记录；迁移时按原课程/题目身份保留，不重写作答。'
 },
 {
  id:'fixed-training',label:'固定训练题库',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/phonetics-content.ts','apps/api/src/connected-speech-content.ts','apps/api/src/shadowing-content.ts','apps/api/src/grammar-path.ts','apps/api/src/spiral-grammar.ts','apps/api/src/graded-reading-questions.ts','apps/api/src/studio-training.ts','apps/web/src/ContentStudioTraining.vue'],
  databaseModels:[],relatedHistoryModels:['PhoneticsAttempt','ConnectedSpeechAttempt','ShadowingAttempt','GrammarPathAttempt'],countSources:[{collection:'fixedTraining',id:'phonetics'},{collection:'fixedTraining',id:'flow'},{collection:'fixedTraining',id:'shadowing'},{collection:'fixedTraining',id:'grammar'},{collection:'fixedTraining',id:'reading'}],
  consumers:['语音基础','自然语流','跟读训练','语法知识树','分级阅读理解'],
  currentEntry:'CMS 固定训练只读目录；内容修改仍需源码与测试提交',
  currentCapabilities:['目录筛选','结构质量提示','题目详情查看'],
  gaps:['缺少编辑/保存/审核/发布','缺少训练内容版本与历史兼容策略'],
  historyPolicy:'历史答题快照和 questionId 保持稳定；迁移后旧记录按原题目身份读取。'
 },
 {
  id:'fixed-life-expression',label:'人生事件、构词与固定表达训练',scope:'curriculum',storage:'mixed',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/life-event-data.ts','apps/api/src/word-formation.ts','apps/api/src/collocation-error-transfer-content.ts','apps/api/src/collocation-exam-composition-content.ts'],
  databaseModels:[],relatedHistoryModels:['LifeEventAttempt','WordFormationAttempt','WordFormationTransferAttempt','WordSenseErrorTransfer','WordSenseCollocationComposition'],countSources:[{collection:'fixedContent',id:'lifeEvents'},{collection:'fixedContent',id:'formationLessons'},{collection:'fixedContent',id:'transferRules'},{collection:'fixedContent',id:'transferRuleQuestions'},{collection:'fixedContent',id:'examCompositionTasks'}],
  consumers:['人生模拟','构词训练','搭配纠错迁移','考试表达练习'],
  currentEntry:'各学习模块读取固定内容源；部分用户结果写入数据库',
  currentCapabilities:['稳定任务 ID','学习尝试持久化','部分表达反馈修订'],
  gaps:['固定题目/事件本身没有 CMS 编辑与发布','内容定义与学习结果模型分散'],
  historyPolicy:'LifeEventAttempt 与构词/表达答题是学习历史；内容版本切换不得覆盖历史快照。'
 },
 {
  id:'story-interactive',label:'故事角色、世界、生活与听力扩展',scope:'curriculum',storage:'postgres',status:'database-unmanaged',priority:'P0',
  sourceFiles:['apps/api/src/story-role.ts','apps/api/src/story-world.ts','apps/api/src/story-life.ts','apps/api/src/story-listening.ts','apps/api/src/story.ts'],
  databaseModels:['StoryRoleScenario','StoryWorldCharacter','StoryWorldEvent','StoryLifePlace','StoryLifeActivity','StoryListeningLesson'],relatedHistoryModels:['StoryRoleSession','StoryWorldDecision','StoryLifeAction','StoryListeningAttempt','IntensiveDictationAttempt'],countSources:[{collection:'database',id:'roleScenarios'},{collection:'database',id:'characters'},{collection:'database',id:'worldEvents'},{collection:'database',id:'places'},{collection:'database',id:'activities'},{collection:'database',id:'listening'}],
  consumers:['角色对话','世界事件','生活行动','故事听力'],
  currentEntry:'学习端只读读取；内容数据由既有数据库初始化/历史迁移提供',
  currentCapabilities:['学习端读取','用户对话/选择/行动记录','部分内容与故事章节关联'],
  gaps:['CMS 没有对应内容 CRUD','缺少内容审核、发布版本、导出与恢复入口'],
  historyPolicy:'StoryRoleSession、StoryWorldDecision、StoryLifeAction 和听力尝试属于学习历史，必须与内容修订分离。'
 },
 {
  id:'scenario-games',label:'情境探索、方位与互动游戏',scope:'curriculum',storage:'mixed',status:'code-managed',priority:'P1',
  sourceFiles:['apps/web/src/ChallengePanel.vue','apps/web/src/challenge-data.ts','apps/web/src/CasePanel.vue','apps/web/src/case-content.ts','apps/web/src/JourneyPanel.vue','apps/web/src/journey-data.ts','apps/web/src/ExplorationPanel.vue','apps/web/src/ExplorationScene.vue','apps/web/src/exploration.ts','apps/web/src/GreyhavenNightPanel.vue','apps/web/src/exploration-night.ts','apps/web/src/greyhaven-art.ts','apps/web/public/greyhaven','apps/api/src/routes.ts'],
  databaseModels:[],relatedHistoryModels:['LearningJourney','localStorage:lingolife-challenge-best-v1','localStorage:lingolife-case-files-v1','localStorage:lingolife:exploration:v1:<level>','localStorage:lingolife:greyhaven-night:v2','localStorage:lingolife:greyhaven-night:v1 (legacy)'],countSources:[{collection:'frontendStatic',id:'challengeModules'},{collection:'frontendStatic',id:'challengeQuestions'},{collection:'frontendStatic',id:'caseFiles'},{collection:'frontendStatic',id:'journeyScenes'},{collection:'frontendStatic',id:'spatialStages'},{collection:'frontendStatic',id:'explorationLevels'},{collection:'frontendStatic',id:'explorationSites'},{collection:'frontendStatic',id:'explorationClues'},{collection:'frontendStatic',id:'nightScenes'},{collection:'frontendStatic',id:'nightChoices'},{collection:'frontendStatic',id:'nightCharacters'},{collection:'frontendStatic',id:'greyhavenIllustrations'}],
  consumers:['情境挑战','方位闯关','探索场景','互动叙事'],
  currentEntry:'学习页面直接导入静态前端数据',
  currentCapabilities:['固定场景和题目展示','部分浏览器本地进度保存'],
  gaps:['缺少统一资产身份与 CMS 编辑器','题目/场景文本与前端交互代码边界未完全分离'],
  historyPolicy:'本地游戏进度需保留稳定场景 ID；内容迁移不得重置用户选择记录。'
 },
 {
  id:'media-files',label:'媒体文件与素材元数据',scope:'media',storage:'mixed',status:'metadata-only',priority:'P1',
  sourceFiles:['apps/api/src/studio-media.ts','apps/api/src/studio-media-metadata.ts','apps/web/src/ContentStudioMedia.vue','apps/web/public/media/story/README.md'],
  databaseModels:['StoryAsset','StudioMediaMetadata','StudioMediaOperation','StudioMediaOperationItem'],countSources:[{collection:'database',id:'storyAssets'},{collection:'database',id:'mediaMetadata'},{collection:'filesystem',id:'storyMediaFiles'}],
  consumers:['故事章节插图/媒体','阅读配图','课程人物与场景素材'],
  currentEntry:'CMS 媒体目录；文件系统扫描与元数据管理',
  currentCapabilities:['文件/引用扫描','标签与备注','批量元数据操作','操作历史','备份/恢复与撤销'],
  gaps:['实际文件只读','缺少文件上传/替换/删除和文件版本管理','浏览器本地听力导入分离'],
  historyPolicy:'未发现引用不代表可删除；先核对全部消费者与备份，再允许文件操作。'
 },
 {
  id:'ai-candidate-library',label:'AI 创作会话与候选资产',scope:'curriculum',storage:'mixed',status:'local-only',priority:'P1',
  sourceFiles:['apps/web/src/ContentStudioAssistant.vue','apps/web/src/studio-library.ts','apps/api/src/studio-library-snapshot.ts'],
  databaseModels:['StudioLibraryRevision'],countSources:[{collection:'database',id:'librarySnapshots'},{collection:'browserLocal',id:'creationSessions'},{collection:'browserLocal',id:'candidateAssets'}],
  consumers:['CMS AI 创作助手','候选编辑','词卡交接','阅读/练习生产'],
  currentEntry:'浏览器创作资料库；数据库整库快照备份',
  currentCapabilities:['本机会话保存','候选编辑','JSON 导出','整库版本快照与恢复','词卡交接'],
  gaps:['候选逐资产仍存 localStorage','跨设备同步和服务端逐资产搜索/权限缺失','整库快照不等于逐资产版本'],
  historyPolicy:'原始模型回复、候选修订、正式学习内容分层保存；快照恢复不得覆盖其他标签页的并发修改。'
 },
 {
  id:'learner-authored-content',label:'个人造句与词族关系',scope:'learner-authored',storage:'postgres',status:'managed-outside-cms',priority:'P2',
  sourceFiles:['apps/api/src/personal-sentence-controller.ts','apps/api/src/word-family-controller.ts','apps/web/src/PersonalSentencePanel.vue','apps/web/src/WordFamilyPanel.vue'],
  databaseModels:['PersonalSentence','PersonalSentenceAnalysis','WordFamily','WordFamilyMember'],countSources:[{collection:'database',id:'personalSentences'},{collection:'database',id:'families'},{collection:'database',id:'familyMembers'}],
  consumers:['个人造句','词族学习','构词迁移'],
  currentEntry:'各自的学习模块和 API',
  currentCapabilities:['个人造句创建/编辑/归档','造句版本与分析','词族和成员维护'],
  gaps:['没有进入 CMS 全局资产目录','需明确个人私有资产权限和跨模块引用'],
  historyPolicy:'个人造句版本、分析和练习记录属于用户自建内容与学习历史；不得按公共教材批量覆盖。'
 },
 {
  id:'reference-corpora',label:'词频、语料与外部词表',scope:'reference',storage:'mixed',status:'partially-managed',priority:'P1',
  sourceFiles:['packages/db/content/cefr/cefrj-vocabulary-profile-1.5.csv','packages/db/content/cefr/octanove-vocabulary-profile-c1c2-1.0.csv','apps/api/src/breadth-bootstrap.ts','apps/api/src/oanc-frequency-import.ts','apps/api/src/oanc-collocation-import.ts'],
  databaseModels:['VocabularyProfileSource','LexemeProfile','VocabularyFrequencySnapshot','LexemeFrequency','CorpusCollocationSnapshot','LexemeCorpusCollocation','DictionaryImportSnapshot'],countSources:[{collection:'database',id:'profileSources'},{collection:'database',id:'profiles'},{collection:'database',id:'frequencies'},{collection:'database',id:'corpusCollocations'},{collection:'database',id:'dictionarySnapshots'}],
  consumers:['词汇等级分析','词频速览','搭配推荐','阅读选词与质量扫描'],
  currentEntry:'受保护的来源导入器和 CSV 内容包',
  currentCapabilities:['来源记录','批量导入','来源快照/部分校验'],
  gaps:['CMS 缺少来源目录、导入差异、授权/版本展示和回滚入口'],
  historyPolicy:'保留上游版本、许可和来源归属；导入只补充参考数据，不覆盖个人掌握度与义项。'
 }
] as const satisfies readonly StudioAssetDefinition[];

export function validateStudioAssetRegistry(rows:readonly StudioAssetDefinition[]=studioAssetRegistry){
 const ids=new Set<string>();
 for(const row of rows){
  if(!row.id.trim()||ids.has(row.id))throw new Error('内容资产注册表 ID 缺失或重复：'+row.id);
  ids.add(row.id);
  if(!row.label.trim()||!row.currentEntry.trim()||!row.historyPolicy.trim())throw new Error('内容资产注册表字段不完整：'+row.id);
  if(!row.sourceFiles.length&&!row.databaseModels.length)throw new Error('内容资产必须声明至少一个来源：'+row.id);
  if(row.priority==='P0'&&['cms-managed','managed-outside-cms'].includes(row.status))throw new Error('已完整管理的资产不能标记为 P0 缺口：'+row.id);
 }
 return {total:rows.length,byStatus:Object.fromEntries([...new Set(rows.map(r=>r.status))].map(status=>[status,rows.filter(r=>r.status===status).length])),byPriority:Object.fromEntries(['P0','P1','P2'].map(priority=>[priority,rows.filter(r=>r.priority===priority).length]))};
}

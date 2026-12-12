export type StudioAssetScope='curriculum'|'reference'|'learner-authored'|'media';
export type StudioAssetStorage='postgres'|'typescript'|'filesystem'|'local-storage'|'csv'|'mixed';
export type StudioAssetStatus='cms-managed'|'partially-managed'|'code-managed'|'database-unmanaged'|'metadata-only'|'local-only'|'managed-outside-cms';
export type StudioAssetPriority='P0'|'P1'|'P2';
export type StudioAssetCountSource={collection:'database'|'fixedContent'|'fixedTraining'|'media';id:string};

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
  sourceFiles:['apps/api/src/routes.ts','apps/web/src/features/vocabulary/WordsPanel.vue','apps/web/src/features/wordbooks/BanksPanel.vue','apps/web/src/features/studio/catalog/ContentStudioBanks.vue','apps/web/src/features/studio/ContentStudioContexts.vue'],
  databaseModels:['Word','Bank','BankWord','WordSense','WordSenseExample','WordSenseCollocation'],countSources:[{collection:'database',id:'banks'},{collection:'database',id:'bankWords'},{collection:'database',id:'words'},{collection:'database',id:'wordSenses'},{collection:'database',id:'examples'},{collection:'database',id:'collocations'}],
  consumers:['个人词汇','目标词库','词汇练习','阅读与媒体查词'],
  currentEntry:'个人词汇/目标词库页面；CMS 词库、词典和搭配例句页面',
  currentCapabilities:['词库创建与选择','词汇导入','词条与义项维护','例句和搭配维护','批量建卡','建卡批次撤销'],
  gaps:['个人义项缺少统一的不可变内容版本历史','CMS 目录未将每个词头/义项作为可独立检索资产'],
  historyPolicy:'掌握度、复习卡、作答和查词历史独立保存；内容修订不得重写学习记录。'
 },
 {
  id:'shared-lexicon',label:'共享词典与 CEFR 参考义项',scope:'reference',storage:'postgres',status:'partially-managed',priority:'P1',
  sourceFiles:['apps/api/src/shared/shared-lexicon.ts','apps/api/src/modules/vocabulary/imports/vocabulary-profile-import.ts','apps/api/src/modules/vocabulary/imports/frequency-wordlist-import.ts','apps/api/src/modules/vocabulary/imports/ecdict-import.ts'],
  databaseModels:['Lexeme','LexemeSense','VocabularyProfileSource','LexemeProfile','LexemePronunciation','LexemeFrequency','DictionaryImportSnapshot','DictionaryEntryReference'],countSources:[{collection:'database',id:'lexemes'},{collection:'database',id:'lexemeSenses'},{collection:'database',id:'pronunciations'},{collection:'database',id:'profileSources'},{collection:'database',id:'profiles'},{collection:'database',id:'frequencies'},{collection:'database',id:'corpusCollocations'},{collection:'database',id:'dictionarySnapshots'}],
  consumers:['CMS 词典','个人词条关联','词汇等级与覆盖分析','阅读难度扫描'],
  currentEntry:'CMS 共享词典审核；独立 CLI/导入流程',
  currentCapabilities:['共享义项来源审核','CEFR 词表导入','词典与词频导入','个人词条关联'],
  gaps:['导入来源、授权、版本和差异分散在多个导入器','参考资料缺少统一资产详情与恢复入口'],
  historyPolicy:'保留来源快照与既有义项关联；禁止按拼写自动合并个人义项。'
 },
 {
  id:'story-chapters',label:'主线故事章节与版本',scope:'curriculum',storage:'postgres',status:'cms-managed',priority:'P2',
  sourceFiles:['apps/api/src/modules/story/story-cms.ts','apps/api/src/modules/story/story-import.ts','apps/api/src/modules/story/story-store.ts','apps/web/src/features/story/StoryCmsPanel.vue','docs/story-content-database.md'],
  databaseModels:['StorySeason','StoryVolume','StoryChapter','StoryRevision','StoryRevisionTarget','StudioStoryReview','StudioStoryReviewEvent'],countSources:[{collection:'database',id:'storyChapters'},{collection:'database',id:'storyRevisions'}],
  consumers:['故事阅读','故事角色对话','世界事件','听力课程','故事进度'],
  currentEntry:'CMS 故事编辑、版本与发布；story:import / story:export',
  currentCapabilities:['草稿保存','导入预演','结构校验','审核状态','版本比较','人工发布','历史版本读取','导入导出'],
  gaps:['季/卷标签等部分元数据仍有维护限制','全局资产目录尚未统一展示全部关联内容'],
  historyPolicy:'发布修订不可变；完成记录按 revisionId 读取历史版本。'
 },
 {
  id:'cms-reading',label:'CMS 生产的阅读文档',scope:'curriculum',storage:'postgres',status:'cms-managed',priority:'P2',
  sourceFiles:['apps/api/src/modules/story/story-cms.ts','apps/api/src/modules/studio/reading/studio-reading-candidate.ts','apps/web/src/features/studio/reading/StudioReadingEditor.vue','apps/web/src/features/studio/catalog/StudioContentCatalog.vue'],
  databaseModels:['ReadingDocument','StudioReadingPublication'],relatedHistoryModels:['StudioReadingAttempt'],countSources:[{collection:'database',id:'readingDocuments'},{collection:'database',id:'studioReadings'}],
  consumers:['阅读材料库','阅读器','阅读成绩历史'],
  currentEntry:'CMS 阅读候选编辑、质量预检与发布',
  currentCapabilities:['候选编辑','结构校验','媒体检查','人工发布','发布版本保留','答题历史'],
  gaps:['普通阅读与分级阅读共享发布表但采用不同内容契约和消费者；普通阅读候选不能直接作为 Lab 测评题目'],
  historyPolicy:'发布内容按 assetId/digest 版本化；阅读尝试绑定已发布版本。'
 },
 {
  id:'reading-lab-fixed',label:'固定分级阅读训练',scope:'curriculum',storage:'mixed',status:'partially-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/reading/materials/reading-lab-content.ts','apps/api/src/modules/reading/materials/reading-lab.ts','apps/api/src/modules/reading/materials/reading-lab-publications.ts','apps/api/src/modules/studio/reading/studio-reading-lab.ts','apps/web/src/features/studio/reading/ContentStudioReadingLab.vue','apps/api/src/modules/reading/materials/reading-content-audit.ts','docs/graded-reading-content-migration.md'],
  databaseModels:['ReadingDocument','StudioReadingPublication','StudioContentReview','StudioContentReviewEvent'],relatedHistoryModels:['ReadingLabSession'],countSources:[{collection:'fixedContent',id:'readingPassages'},{collection:'fixedContent',id:'readingQuestions'}],
  consumers:['分级阅读目录','开始/恢复阅读','查词','评分','首次测评','阅读成长统计'],
  currentEntry:'CMS 分级阅读工作台；reading:audit 只读快照与身份检查',
  currentCapabilities:['固定篇章目录与草稿编辑','独立新增教材及等级选择','导入预演','版本绑定审核与发布','独立教材发布后进入普通训练目录','学习端读取有效发布版本并兼容静态原版','历史会话按 ID 与 digest 精确解析'],
  gaps:['独立教材尚缺批量内容导入及生产交接，首次独立测评暂保留既有资格','静态教材仍作兼容源，尚未完成用户库全部基线导入与实例覆盖核验','缺少区分 Lab 已发布资产与普通阅读文档的精确覆盖计数'],
  historyPolicy:'必须保留 passageId + passageDigest + level、精确 JSON 序列化、题目 ID 和评分语义；旧会话继续解析旧版本。'
 },
 {
  id:'topic-courses',label:'主题词汇、主题阅读与螺旋咖啡课程',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/immersion/topic-vocabulary-content.ts','apps/api/src/modules/practice/spiral-cafe-content.ts','apps/api/src/modules/reading/materials/graded-reading-questions.ts','apps/api/src/modules/immersion/topic-vocabulary.ts','apps/api/src/modules/core/core-consensus-content.ts','apps/api/src/modules/core/core-theme-content.ts'],
  databaseModels:[],relatedHistoryModels:['TopicVocabularyAttempt','SpiralGrammarAttempt','CoreReadingSignal','CoreReadingCapture'],countSources:[{collection:'fixedContent',id:'topicUnits'},{collection:'fixedContent',id:'spiralCafeUnits'}],
  consumers:['故事主题课程','主题词汇练习','主题阅读','螺旋语法','学习成长统计'],
  currentEntry:'学习页面只读课程；修改源文件并提交软件版本',
  currentCapabilities:['稳定课程/题目 ID','学习作答记录','CEFR 目标等级标注'],
  gaps:['没有 CMS 编辑、批量修改、审核、发布和内容版本','学习记录与课程内容的版本边界需要固定'],
  historyPolicy:'TopicVocabularyAttempt 等仅为学习记录；迁移时按原课程/题目身份保留，不重写作答。'
 },
 {
  id:'reading-extensions',label:'核心阅读、自适应阅读与拓展等级课程',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/reading/materials/core-reading-content.ts','apps/api/src/modules/reading/plans/adaptive-reading-content.ts','apps/api/src/modules/immersion/wider-level-content.ts','apps/api/src/modules/core/core-consensus-content.ts','apps/api/src/modules/core/core-theme-content.ts'],
  databaseModels:[],relatedHistoryModels:['CoreReadingSignal','CoreReadingCapture','ReadingLabSession'],
  countSources:[{collection:'fixedContent',id:'coreReadingUnits'},{collection:'fixedContent',id:'adaptiveReadingUnits'},{collection:'fixedContent',id:'widerLevelUnits'}],
  consumers:['核心阅读','自适应阅读','跨等级阅读','词汇巩固与阅读迁移'],
  currentEntry:'学习页面读取固定课程；内容修改仍需源码与软件版本发布',
  currentCapabilities:['稳定单元与词条 ID','等级和题目结构','阅读学习历史独立持久化'],
  gaps:['缺少 CMS 资产详情、批量编辑、审核与发布','核心阅读和自适应阅读存在内容引用/派生关系，迁移前需明确 canonical source 与版本依赖'],
  historyPolicy:'CoreReadingSignal、CoreReadingCapture 和 ReadingLabSession 均为学习历史；迁移保留稳定单元/题目身份和旧内容解析。'
 },
 {
  id:'fixed-training',label:'固定训练题库',scope:'curriculum',storage:'typescript',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/practice/phonetics-content.ts','apps/api/src/modules/practice/connected-speech-content.ts','apps/api/src/modules/practice/shadowing-content.ts','apps/api/src/modules/practice/grammar-path.ts','apps/api/src/modules/reading/materials/graded-reading-questions.ts','apps/api/src/modules/studio/studio-training.ts','apps/web/src/features/studio/ContentStudioTraining.vue'],
  databaseModels:[],relatedHistoryModels:['PhoneticsAttempt','ConnectedSpeechAttempt','ShadowingAttempt','GrammarPathAttempt'],countSources:[{collection:'fixedTraining',id:'phonetics'},{collection:'fixedTraining',id:'flow'},{collection:'fixedTraining',id:'shadowing'},{collection:'fixedTraining',id:'grammar'},{collection:'fixedTraining',id:'reading'}],
  consumers:['语音基础','自然语流','跟读训练','语法知识树','分级阅读理解'],
  currentEntry:'CMS 固定训练只读目录；内容修改仍需源码与测试提交',
  currentCapabilities:['目录筛选','结构质量提示','题目详情查看'],
  gaps:['缺少编辑/保存/审核/发布','缺少训练内容版本与历史兼容策略'],
  historyPolicy:'历史答题快照和 questionId 保持稳定；迁移后旧记录按原题目身份读取。'
 },
 {
  id:'fixed-life-expression',label:'人生事件、构词与固定表达训练',scope:'curriculum',storage:'mixed',status:'code-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/immersion/life-event-data.ts','apps/api/src/modules/vocabulary/words/word-formation.ts','apps/api/src/modules/collocations/collocation-error-transfer-content.ts','apps/api/src/modules/collocations/collocation-exam-composition-content.ts','apps/api/src/modules/core/core-transfer-content.ts','apps/api/src/modules/immersion/wider-level-content.ts'],
  databaseModels:[],relatedHistoryModels:['LifeEventAttempt','WordFormationAttempt','WordFormationTransferAttempt','WordSenseErrorTransfer','WordSenseCollocationComposition'],countSources:[{collection:'fixedContent',id:'lifeEvents'},{collection:'fixedContent',id:'formationLessons'},{collection:'fixedContent',id:'transferRules'},{collection:'fixedContent',id:'transferQuestions'}],
  consumers:['人生模拟','构词训练','搭配纠错迁移','考试表达练习'],
  currentEntry:'各学习模块读取固定内容源；部分用户结果写入数据库',
  currentCapabilities:['稳定任务 ID','学习尝试持久化','部分表达反馈修订'],
  gaps:['固定题目/事件本身没有 CMS 编辑与发布','内容定义与学习结果模型分散'],
  historyPolicy:'LifeEventAttempt 与构词/表达答题是学习历史；内容版本切换不得覆盖历史快照。'
 },
 {
  id:'story-interactive',label:'故事角色、世界、生活与听力扩展',scope:'curriculum',storage:'postgres',status:'partially-managed',priority:'P0',
  sourceFiles:['apps/api/src/modules/story/story-role.ts','apps/api/src/modules/story/story-world.ts','apps/api/src/modules/story/story-life.ts','apps/api/src/modules/story/story-listening.ts','apps/api/src/modules/story/story.ts','apps/api/src/modules/studio/interactive/studio-interactive-assets.ts','apps/api/src/modules/studio/interactive/studio-interactive-revisions.ts','apps/api/src/modules/studio/interactive/studio-world-event-editor.ts','apps/web/src/features/studio/interactive/StudioInteractiveAssets.vue'],
  databaseModels:['StoryRoleScenario','StoryWorldCharacter','StoryWorldEvent','StoryLifePlace','StoryLifeActivity','StoryListeningLesson','StudioInteractiveAssetRevision'],relatedHistoryModels:['StoryRoleSession','StoryWorldDecision','StoryLifeAction','StoryListeningAttempt','IntensiveDictationAttempt'],countSources:[{collection:'database',id:'roleScenarios'},{collection:'database',id:'characters'},{collection:'database',id:'worldEvents'},{collection:'database',id:'places'},{collection:'database',id:'activities'},{collection:'database',id:'listening'}],
  consumers:['角色对话','世界事件','生活行动','故事听力'],
  currentEntry:'CMS 资产与审核 → 互动内容；世界事件编辑及版本管理',
  currentCapabilities:['六类内容分页、筛选、详情及关系查看','六类基线修订与历史读取','世界事件草稿、审核、版本发布、比较和恢复为新草稿','历史学习快照独立保留'],
  gaps:['世界事件发布修订尚未切换至学习端消费者，运行时仍读取原始业务内容','其他五类尚缺完整结构化编辑、审核发布及消费者接入','缺少新增互动资产、批量内容导入导出与实际实例覆盖核验'],
  historyPolicy:'StoryRoleSession、StoryWorldDecision、StoryLifeAction 和听力尝试属于学习历史，必须与内容修订分离。'
 },
 {
  id:'scenario-games',label:'情境探索、方位与互动游戏',scope:'curriculum',storage:'mixed',status:'code-managed',priority:'P1',
  sourceFiles:['apps/web/src/features/immersion/challenge-data.ts','apps/web/src/features/immersion/journey-data.ts','apps/web/src/features/immersion/exploration.ts','apps/web/src/features/immersion/exploration-night.ts','apps/web/src/features/immersion/greyhaven-art.ts','apps/web/public/greyhaven'],
  databaseModels:[],
  consumers:['情境挑战','方位闯关','探索场景','互动叙事'],
  currentEntry:'学习页面直接导入静态前端数据',
  currentCapabilities:['固定场景和题目展示','部分浏览器本地进度保存'],
  gaps:['缺少统一资产身份与 CMS 编辑器','题目/场景文本与前端交互代码边界未完全分离'],
  historyPolicy:'本地游戏进度需保留稳定场景 ID；内容迁移不得重置用户选择记录。'
 },
 {
  id:'media-files',label:'媒体文件与素材元数据',scope:'media',storage:'mixed',status:'metadata-only',priority:'P1',
  sourceFiles:['apps/api/src/modules/studio/media/studio-media.ts','apps/api/src/modules/studio/media/studio-media-metadata.ts','apps/web/src/features/studio/media/ContentStudioMedia.vue','apps/web/public/media/story/README.md'],
  databaseModels:['StoryAsset','StudioMediaMetadata','StudioMediaOperation','StudioMediaOperationItem'],countSources:[{collection:'database',id:'storyAssets'},{collection:'database',id:'mediaMetadata'},{collection:'media',id:'storyMediaFiles'}],
  consumers:['故事章节插图/媒体','阅读配图','课程人物与场景素材'],
  currentEntry:'CMS 媒体目录；文件系统扫描与元数据管理',
  currentCapabilities:['文件/引用扫描','标签与备注','批量元数据操作','操作历史','备份/恢复与撤销'],
  gaps:['实际文件只读','缺少文件上传/替换/删除和文件版本管理','浏览器本地听力导入分离'],
  historyPolicy:'未发现引用不代表可删除；先核对全部消费者与备份，再允许文件操作。'
 },
 {
  id:'ai-candidate-library',label:'AI 创作会话与候选资产',scope:'curriculum',storage:'mixed',status:'local-only',priority:'P1',
  sourceFiles:['apps/web/src/features/studio/ContentStudioAssistant.vue','apps/web/src/features/studio/catalog/studio-library.ts','apps/api/src/modules/studio/catalog/studio-library-snapshot.ts'],
  databaseModels:['StudioLibraryRevision'],
  consumers:['CMS AI 创作助手','候选编辑','词卡交接','阅读/练习生产'],
  currentEntry:'浏览器创作资料库；数据库整库快照备份',
  currentCapabilities:['本机会话保存','候选编辑','JSON 导出','整库版本快照与恢复','词卡交接'],
  gaps:['候选逐资产仍存 localStorage','跨设备同步和服务端逐资产搜索/权限缺失','整库快照不等于逐资产版本'],
  historyPolicy:'原始模型回复、候选修订、正式学习内容分层保存；快照恢复不得覆盖其他标签页的并发修改。'
 },
 {
  id:'learner-authored-content',label:'个人造句与词族关系',scope:'learner-authored',storage:'postgres',status:'managed-outside-cms',priority:'P2',
  sourceFiles:['apps/api/src/modules/practice/personal-sentence-controller.ts','apps/api/src/modules/vocabulary/words/word-family-controller.ts','apps/web/src/features/immersion/PersonalSentencePanel.vue','apps/web/src/features/vocabulary/WordFamilyPanel.vue'],
  databaseModels:['PersonalSentence','PersonalSentenceAnalysis','WordFamily','WordFamilyMember'],countSources:[{collection:'database',id:'personalSentences'},{collection:'database',id:'families'},{collection:'database',id:'familyMembers'}],
  consumers:['个人造句','词族学习','构词迁移'],
  currentEntry:'各自的学习模块和 API',
  currentCapabilities:['个人造句创建/编辑/归档','造句版本与分析','词族和成员维护'],
  gaps:['没有进入 CMS 全局资产目录','需明确个人私有资产权限和跨模块引用'],
  historyPolicy:'个人造句版本、分析和练习记录属于用户自建内容与学习历史；不得按公共教材批量覆盖。'
 },
 {
  id:'reference-corpora',label:'词频、语料与外部词表',scope:'reference',storage:'mixed',status:'partially-managed',priority:'P1',
  sourceFiles:['packages/db/content/cefr/cefrj-vocabulary-profile-1.5.csv','packages/db/content/cefr/octanove-vocabulary-profile-c1c2-1.0.csv','apps/api/src/modules/breadth/breadth-bootstrap.ts','apps/api/src/modules/vocabulary/imports/oanc-frequency-import.ts','apps/api/src/modules/collocations/oanc-collocation-import.ts'],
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

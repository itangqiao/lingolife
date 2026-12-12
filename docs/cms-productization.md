# CMS 产品化专项：设计基准与 P0 验收

基线 5ec89e9e44e9a1bcc5823f3aa2b303eba69dcda6；分级阅读迁移由开放 PR #171 独立推进。本轮不修改其文件、数据库结构或学习记录，不引入新 UI 框架。参考产品真实界面取自官方文档截图，尚未登录四款产品逐项实操。

## 设计基准
- Attio：核心表格、对象和视图。[表格](https://attio.com/help/reference/managing-your-data/views/create-and-manage-table-views) [批量更新](https://attio.com/help/reference/managing-your-data/lists/bulk-updating-lists) [记录](https://attio.com/help/reference/managing-your-data/records/create-and-view-records)。
- Linear：简洁视觉、列表密度、键盘与快速预览。[显示选项](https://linear.app/docs/display-options) [自定义视图](https://linear.app/docs/custom-views) [快捷创建](https://linear.app/docs/creating-issues)。
- Ghost：正文中心、内容块、属性侧栏、预览和发布。[编辑器](https://ghost.org/help/using-the-editor/) [发布](https://ghost.org/help/publishing-content/)。
- Sanity Studio：结构化字段、引用、草稿与不可变历史。[结构](https://www.sanity.io/docs/studio/structure-builder-introduction) [草稿版本](https://www.sanity.io/docs/content-lake/drafts-and-versions) [历史](https://www.sanity.io/docs/user-guides/history-experience)。
- 1Panel、Directus、Strapi 退出主要视觉基准。保留 Vue3、现有 API、组件和数据模型。

## UI 规范（初值，以实测迭代）
桌面默认 36px 行高、可选 32px 紧凑密度；正文 14px、表格 13–14px、标题 18–20px；辅助文字 12–13px，仅用于必要元数据；控件 30–32px，圆角 4–6px，1px 低对比度边框，4/8/12/16/24 间距，单一强调色。列表优先满宽；侧边详情使用约 480–640px（空间不足时堆叠）；长文约 720–800px。避免 KPI 卡片堆叠、重复标题、常驻长说明。错误、截断、未保存、权限及发布安全提示始终可见。键盘可达、原生表格语义、输入法兼容；不得仅靠颜色表达状态。

## 内容覆盖审计（初步源码证据，未测全库）
覆盖定义：每个可学习的内容类型及实例可在 CMS 检索、创建/导入、编辑、校验、预览、审核、发布/下架、追踪版本并被真实消费者读取；只读参考词典允许以授权导入/替换流程管理。个人学习记录、FSRS、掌握度、答案快照不作为可编辑内容资产。覆盖率按已盘点内容类型及实际实例双分母，分母未完整建立前不报告百分比。

| 类型 | 已有证据 | 缺口/下一步 |
|---|---|---|
| 词库/词头/义项/搭配/例句 | ContentStudioBanks/Dictionary/Contexts，批量建卡及审核 API | 验证各实体 CRUD、版本、跨页筛选、批量安全；词典参考与个人历史分离 |
| 故事/章节/场景/角色 | StoryCmsPanel、story-cms、生命周期 API | 复用已有编辑、版本和发布，改善长文交互，核实角色和素材边界 |
| 自制阅读 | StudioReadingEditor、reading/publish | 检索编辑既有发布版本及草稿、版本关联 |
| 固定分级阅读 | reading-lab-content、topic-vocabulary-content；#171 | 等 #171 清点及消费者接入，禁止重复迁移 |
| 自制练习 | StudioExerciseEditor、exercise revisions/publish | 统一版本详情和编辑入口 |
| 固定训练/语法/语音/跟读/情景 | studio-training、phonetics/connected-speech/shadowing/core/spiral 内容源 | 逐一核对真实消费者、可编辑范围、稳定身份和独立发布链路 |
| 媒体/资源引用 | ContentStudioMedia、media/metadata、relations | 核实文件、引用和版本完整性，防止删除在用资源 |
| AI 候选/批量计划/资料库 | ContentStudioAssistant、StudioBatchProduction、library/revisions | 本机候选及数据库快照边界，审核前不得自动发布 |

资产目录目前仅四类（cards/reading/exercise/story），数据库每类最多 100，媒体与固定训练另行管理；不能将目录覆盖等同于 100% CMS 覆盖。后续补全源码及真实数据清单，并记录每类消费者、总量、可管理量、缺口、证据和责任 PR。

## P0 本轮
- 保留 catalogRows、filterCatalog、filterReviews、原审核保存乐观锁、原发布确认、原事件及 API。
- 全部资产为默认视图，审核队列独立，原卡片统计合并为视图计数；使用紧凑语义表格、单行快捷筛选、折叠审核筛选及说明；选择审核后在相邻详情区编辑，窄屏堆叠。
- 仅对已有能力提供操作，审核状态编辑沿用既有表单，历史发布内容不伪装为可直接改写。行内字段编辑、多选与批量写入留待后续具备版本校验及预演后实施。
- 验收：生产构建 Chromium 实测资产视图、筛选、审核打开/关闭、取消放弃、保存请求、移动端无全局横向溢出；截图须人工查看，真实数据库行为由隔离 CI 检查。完整 CI 通过、实际截图复核、无依赖冲突才合并。

## 后续
P0：全类型及实例覆盖审计；服务端分页与总数、版本感知编辑、素材和固定训练入口。P1：行内编辑、多选批量预演、连续录入、视图保存和快捷键；Ghost 式结构化正文编辑；统一审核、发布及修订。P2：AI 生产工作台、内容关系与治理效率。以实际管理任务的完成时间、操作次数、错误恢复及截图评审验收；普通内容新增不触发源码 PR 或 SQL 内容迁移。

## CI #1004 实际验收记录

- API 双分片、类型检查、Web 单测/构建、隔离 PostgreSQL 迁移/历史版本及完整恢复均成功。既有学习进度 Chromium 场景通过。CMS Chromium 在审核优先级精确名称定位处超时，完整门禁失败。
- 已下载并人工查看该 head 的 `cms-catalog/01-assets-desktop.png` 和 `failure.png`：表格已正确呈现；审核表单已加载，但全局 `aside` 导航样式将详情栏限制为 230px，留出大片空白。修复为独立 complementary 容器，桌面分配 360–480px；明确审核下拉框可访问名称，追加桌面宽度与移动端重新打开/已保存优先级/溢出断言。此次修复后 CI 和新截图仍需验收。

## CI #1006 与集成验收

- 提交 88f4f51 的完整 CI、隔离 PostgreSQL 恢复、生产构建 Chromium 场景均通过。人工复核同一 run 的四张实际 PNG：资产表格、桌面审核、移动资产、移动审核。详情栏恢复预期宽度，移动端无页面级横向溢出，保存的优先级重新打开仍为高。移动表格需内部横向滚动，桌面双栏打开时可见列减少；后续改进操作可达性、列布局和重复计数，不阻塞本轮 P0。
- 主分支已合并 #174（cd0c480），保留其全部首页浏览器场景与 CMS 场景，合并至专项分支后以新代码树重新执行完整 CI；未修改首页业务文件、数据库、#171 或 #175 分支。

## CI #1009 与主线协调

- 4e88dc2 完整集成 CI 通过（tested tree ac0a5f1），人工复核同一 run 的 4 张 Chromium PNG；桌面表格、审核详情及移动端保存状态通过第一阶段验收。重复刷新入口、可见列与移动横向滚动距离留下一阶段。
- main 在验收期间合并 #175 至 d22e866，差异仅首页两组件和 progress-browser.mjs 新增首页回归。保留其全量测试与 CMS 独立脚本，再次验证最新集成树。建议 #176、#171 与本 PR 采用串行合并窗口，避免反复主线变更导致验收树失效；不修改其他分支。

## 第二阶段：源码覆盖清点与行内编辑（基线 826ccb2，主线 CI #1014 通过）

以下为源码级资产清单（资产族与子类，尚未运行用户真实数据库实例盘点）。依据实际 Prisma model、CMS route 和消费模块；覆盖状态以检索、创建、编辑、审核、发布、历史各项证据为准。单纯可读目录、生产候选或个人学习历史不能计作完整内容生命周期。

| 资产子类 | 当前持久化/源 | CMS 入口与缺口 |
|---|---|---|
| 词库、成员、个人词头 | Bank、BankWord、Word | banks/现有词库工具；#177 管学习端入口，核对管理端与移除安全 |
| 共享词典与义项 | Lexeme、LexemeSense、DictionaryEntryReference | dictionary/sense；只读参考导入与审核分离 |
| 个人义项、例句、搭配 | WordSense、WordSenseExample、WordSenseCollocation、WordSenseCollocationRevision | cards、contexts；归档、已有学习快照与历史不可覆盖 |
| 词族及派生、音标、词频、等级、语料参考 | WordFamily/Member、LexemePronunciation、LexemeFrequency、LexemeProfile、LexemeCorpusCollocation | dictionary、coverage；核对独立导入/编辑与来源，参考快照保持只读 |
| 故事季、卷、章节、修订、目标词 | StorySeason/Volume/Chapter/Revision/RevisionTarget | edit、lifecycle、chapter/publish；核对所有版本与下架行为 |
| 角色、对话情景、世界事件、地点与活动 | StoryRoleScenario、StoryWorldCharacter/Event、StoryLifePlace/Activity/Action | 核对故事编辑、角色与人生模拟消费者；运行时 WorldState/Decision/Session 属学习历史 |
| 听力课程 | StoryListeningLesson | 核对故事听力消费及独立管理链路 |
| 自制阅读 | ReadingDocument、StudioReadingPublication | reading/publish；目录只返回发布摘要，核对旧版与非 Studio 文档、正文修订/下架 |
| 固定分级阅读与主题阅读 | reading-lab-content、topic-vocabulary-content、graded-reading-questions | #171 原始快照迁移；保留 ID、答案历史 |
| 自制练习 | StudioExerciseRevision | exercise/revisions、publish；版本目录最多 100，需分页 |
| 固定语音、语流、跟读、语法、阅读题 | phonetics-content、connected-speech-content、shadowing-content、grammar-path、graded-reading-questions | trainingCatalog 五类真实消费者题目，当前只读与结构检查 |
| 其他固定训练内容 | core-consensus/theme/reading/transfer-content、adaptive-reading-content、spiral-cafe-content、wider-level-content、collocation-error-transfer/exam-composition-content | 未纳入上述五类目录的源码需逐项追踪消费者、稳定 ID 和可编辑发布方式 |
| 媒体文件、引用及元数据 | StoryAsset、StudioMediaMetadata、StudioMediaOperation | media/metadata、relations；扫描边界、引用完整性、文件历史 |
| AI 候选、资料库、批次 | localStorage、StudioLibraryRevision、SenseCurationBatch、StudioBatchPlan/Task | assistant、import、cards、batch；区分生产记录和已发布资产 |
| 审核元数据 | StudioContentReview/Event、StudioStoryReview/Event、StudioVisualReview | 仅绑定真实版本或批次，审核不改变发布；全量审计需区分不同治理对象 |

当前目录读取 reading/exercises/publishedExercises/batches 各至多 100，故事使用章节最新与发布版本；不能将这些记录相加作为全库总数。真实实例分母待通过受保护、只读的数据库计数及固定源码清单建立（用户库尚不可访问）；不报告覆盖百分比，不复制或迁移学习数据。

本轮仅对已支持通用审核的四类数据库对象开放优先级行内编辑：复用 parseReview、content-review/save、expectedVersion 和服务端历史事务，保存其他字段原值，详情编辑期间禁止行内保存；失败使审核缓存失效并要求刷新，避免旧版本覆盖。操作列固定在横向滚动容器右侧，保留语义表格与键盘可达。新增浏览器场景：成功写入、409 冲突、刷新后保存并保留并行修改、移动固定操作列。后续真实 CI 和截图验收；普通内容变更、数据库迁移和共享 CI 文件均不在本轮范围。

## 全库数量盘点（阶段一）

#178 CI #1016 通过并合并至 084cbf5；本轮独立添加 CMS 守卫下的只读 content-inventory 接口，按 RepeatableRead 事务统计 26 个已确认数据库实体的实际记录数，复用 trainingCatalog 统计已接入的五类固定题库。前端按需读取，记录统计时间和错误，避免每次打开目录额外全库扫描。文档与发布记录、关联与修订均为不同分母，禁止汇总为单个总数或覆盖百分比。仍需清点其他固定内容、参考词典数据、磁盘媒体及本机候选，并建立每类实际生命周期可管理数量；分页/全量搜索另行推进。新增隔离 PostgreSQL 计数核对及 Chromium 超过 100 条的数量展示场景。用户真实数据库尚未访问；当前仅提交代码，等待 CI 和截图。

## 数据库目录分页（阶段一）

基于主线 CI #1024 已通过的 9c8a2c5。新增受 CMS 守卫保护的 content-catalog/page；参数化 SQL 在 RepeatableRead 快照内精确计数与分页（25 条），支持标题、ID、类型、等级、状态、审核状态、优先级、标签等筛选。四类数据库资产范围为所有故事和练习修订、CMS 发布阅读与建卡批次；历史未发布修订单独标记，原始版本与学习历史保留。读取摘要，不返回候选正文和答案。排序按审核优先级、日期及稳定 key。独立数据库全量视图复用原表格与审核，筛选显式提交以避免每次键入扫描；本机候选及原最近目录继续保留。此阶段未合并两种数据源的全局分页，也未扩展到其他未覆盖的内容实体；不声称全库所有学习资产可编辑。新增隔离数据库 127 个修订的分页/计数/历史及参数验证与 Chromium 跨 100 条搜索场景。待完整 CI 与实际截图。

## 审核批量编辑（阶段一）

限定当前页可审核对象，最多 25 条；支持逐条选择、当前页全选与取消，筛选、翻页、刷新、详情编辑清空选择。只读预览展示原优先级、目标优先级及实际变更数量，确认后在 Serializable 事务内重新校验全部目标、版本和预览摘要，一次提交全部变更及历史事件；重复目标、过期版本、缺失目标、无效确认拒绝，原值相同不写入。其他审核字段及发布内容保持原样。新增隔离 PostgreSQL 预览/冲突/无变化与历史断言，以及真实 Chromium 多选、全选、预览、确认、冲突验证。跨页选择和批量发布不在范围内。待完整 CI 与截图验收。

## 审核弹窗与连续处理（阶段一）

#183 完整 CI #1031 通过，人工复核批量预览截图，已合并 e36c105（验收树完全一致）。批量预览在列表上方占用较大纵向空间，本轮提取 StudioDialog 原生 dialog：焦点限制与 Escape 关闭、忙碌期间禁止取消、统一标题/正文/操作区、移动宽度约束；保留原预览和原子事务。审核详情捕获打开时本页审核对象顺序，上一条/下一条与保存并审核下一条使用现有编辑器、脏状态确认及版本保存；只在保存成功后推进，顺序不因优先级重排漂移。连续范围仅当前页审核，本轮未扩展正文或词卡连续录入。增加 Chromium 模态状态、Escape 取消不写入、保存后前进及返回复查断言。待 CI 及截图。

## 连续候选编辑（阶段一）

#184 完整 CI #1034 通过，人工复核弹窗及连续审核截图，合并至 fa2ae89，验收树一致。复用既有资料库与持久化机制，在候选编辑中捕获当前筛选列表的稳定 ID 顺序，支持上一份/下一份和保存并编辑下一份；保存失败、外部缓存变化、未应用结构化字段、未保存修改均沿用保护。仅编辑本机候选修订，原始创作与正式学习内容保持原样。新增 Chromium 词卡候选连续处理、取消切换、保存返回、外部并发拒绝写入场景。此轮不涉及新增内容创建、正式发布或正文编辑器改造；待 CI 及实际截图。

## 阅读正文编辑器（阶段一）

#185 CI #1037 通过，实际候选编辑截图显示资料列表与大文本框纵向堆叠；已合并 fb85993，主线 CI #1039 通过。本轮阅读候选采用最大 760px 居中文章画布、大字号标题、独立自适应段落、正文预览；原 JSON 收起为高级编辑，配图位置和原结构保持，复用已有图片移除检查和阅读候选校验。新增“保存阅读修订”，由现有父组件接收规范化 JSON、等待结构化状态同步后复用本机持久化及并发保护；不自动发布、不引入富文本格式或数据库变更。词汇、配图、理解题、质检沿用既有 Tab。新增真实 Chromium 正文修改、预览、保存、题目及词汇不变、移动端溢出验证。尚未完成 CI 与截图，后续继续编辑器布局及其他内容资产管理。

## 独立阅读编辑工作区（阶段二）

#186 修复后 CI #1042 通过，人工复核桌面与移动截图，合并 3315851、主线 CI #1043 通过；并行 #182 后基线 7a26859 的 CI #1044 通过。现有画布仍被资料库和重复审核包围。本轮复用原生 dialog 全屏呈现阅读候选（非阅读候选维持原入口），统一顶部返回/保存状态/保存按钮，六个工作区含正文、词汇、配图、理解题、质量审核、内容设置；后者收纳候选名称、原始 JSON、词汇发现、候选审核导出与连续候选导航。保留原保存校验、未应用字段、localStorage 并发保护与人工发布；Escape/返回经原脏状态确认。无 API、数据库、正文格式或发布变更。Chromium 扩展模态状态、设置、单一保存入口、未保存取消退出、保存后返回重开、移动宽度检查。待完整 CI、实际截图和最新 main 合并验收。

## 词卡结构化录入（阶段一）

#188 CI #1046 通过并合并 8d43294；主线 CI #1047/#1048 通过。复用既有字面 TSV 交接格式，将词卡候选与匹配交接入口共用 StudioCardGrid：四列紧凑行内输入、连续新增与末行 Enter、显式删除确认、待补齐行数、原始 TSV 批量粘贴。只解析可无损映射的三/四列，非标准文本回退原文，保留原始候选来源，沿用 100 行、12000 字符及字段限制；不推断词义或词头。编辑更新候选内存/原有本机保存机制，交接继续调用原 planDraftPaste/stageStudioCards 及缓存并发检查，正式保存仍由建卡预检确认。新增纯函数测试及 Chromium 连续录入、保存回读、非标准文本保留场景。无数据库、API 变更；真实词库交接使用既有测试，新增界面待完整 CI 与截图。


### 词卡结构化录入验收补充

PR #190 的 Chromium 测试覆盖候选表格桌面/移动布局（390px 页面无横向溢出、宽表仅在自身区域滚动）、原始 TSV 非标准内容保留、连续候选保存与外部缓存冲突保护；新增共享交接表格的真实浏览器路径：候选进入匹配、精确词库查询、预览两条、确认写入本机待建卡草稿，并验证词库 ID、词条 ID 和选中状态。截图包含桌面候选表格、移动候选表格和词库交接预览。数据仍只写入原有本机草稿缓存，未正式入库。

## 全量资产注册表验收（#205、#208、#209）

- #205 内容资产注册表已合并；CI #1103 全部必要 job 通过。
- #208 将 Chromium 资产注册表脚本接入 CI，并将测试夹具扩展为 15 个真实注册表资产族；P0/P1/P2 数量断言分别为 6/6/3，源码管理状态为 6。合并提交 `0b193dc`。
- #209 对 15 个资产族逐项执行详情切换断言，CI #1113 的 API 双分片、Web、数据库/API 构建及完整门禁全部通过；合并提交 `789be6d`。
- 已人工查看 CI #1113 的 CMS 桌面注册表、移动注册表及移动全库盘点截图。桌面双栏详情清晰；移动端页面无全局横向溢出，宽表在自身区域横向滚动，详情面板堆叠显示。
- 注册表是源码定义的资产族目录；15 个族的 UI 可见性和筛选通过，不代表 15 个族已具备 CRUD，也不代表实例覆盖率已达标。真实数据库计数与固定源码数量仍按实体分别报告。

## 下一阶段 P0：数据库互动内容生命周期

范围锁定为六类既有学习内容实体：
- `StoryRoleScenario`：角色对话情景；
- `StoryWorldCharacter`：世界角色资料；
- `StoryWorldEvent`：世界事件及分支选项；
- `StoryLifePlace`：生活地点；
- `StoryLifeActivity`：地点活动；
- `StoryListeningLesson`：故事听力课程。

### 生命周期与版本设计约束

1. 统一 CMS 入口提供服务端分页、类型/等级/章节筛选、搜索、详情抽屉和关系跳转；显示稳定 ID、所属章节、角色/地点关联、内容状态及最近修订。
2. 新增内容修订记录，使用 `assetType + assetId + version` 稳定定位；草稿编辑不改变学习端当前可见内容。发布事务须校验预期版本、资产归属及引用完整性。
3. 发布时原子切换学习端读取的当前版本；已发布修订不可变。回滚以旧修订创建新版本并重新发布，禁止覆盖历史版本。
4. 六类实体分别使用严格结构校验器，检查必填字段、等级、章节、角色、地点、活动及事件分支引用；禁止将任意 JSON 直接写入生产表。
5. 既有六类内容表作为稳定业务身份与关系锚点；历史学习记录继续引用原始 ID。角色对话 session snapshot、世界决策 snapshot、生活行动 snapshot、听力 attempt answers 和故事章节 revisionId 均保持原值。
6. 数据迁移先做只读盘点和 dry-run，逐条比较旧内容与初始版本快照；迁移具备幂等性、数量核对、校验和及恢复方案。无确认的生产数据不得覆盖。
7. 审核与发布复用 CMS 既有版本/审核交互模式，保留审阅历史、并发冲突提示和发布确认；编辑与学习端运行时状态分离。

### 分阶段交付

- P0-A：数据库实体只读目录、分页/筛选/详情、关系完整性审计和只读计数；确认全部真实消费者及种子/迁移来源。
- P0-B：版本表、幂等基线快照迁移、旧版本读取测试、回滚/恢复测试。
- P0-C：六类结构化编辑器、草稿保存、校验、版本比较、审核、发布与回滚。
- P0-D：逐一切换六类学习端消费者读取已发布版本；隔离 PostgreSQL 验证迁移前后学习路径、并发和历史快照。
- 每阶段独立 PR；先完成一类端到端垂直切片，再扩展其余类型。不得一次性改写六类运行时或同时迁移固定 TypeScript 课程。

### 本阶段验收门槛

- 每类内容的真实数据库记录数与可管理记录数分别报告；所有分页总数可复核。
- 草稿对学习端不可见；发布只影响新建学习会话/事件；既有学习记录和快照保持逐字节等价。
- 重复提交幂等；旧版本并发保存返回冲突；无效关联、错误等级和无效分支拒绝发布。
- 发布失败事务完整回滚；恢复旧版通过创建新修订完成。
- Chromium 桌面/移动端验证连续录入、详情抽屉、脏状态退出、校验失败、审核、发布和版本恢复；截图人工复核。
- 全部必要 CI、隔离数据库迁移与恢复、真实消费者回归通过后才允许合并。

## 互动内容版本存储 P0-B

- 新增 `StudioInteractiveAssetRevision` 统一修订表，使用 `assetType + assetId + version` 唯一约束、内容 SHA-256 digest、状态、基线标记和发布时间。
- 六类现有内容的 V1 基线通过显式命令 `STUDIO_INTERACTIVE_BASELINE=1 npm run studio:interactive-baseline -w @lingolife/api` 生成；迁移 SQL 只建表与索引，不将普通学习内容写入 SQL migration。
- 基线生成按资产类型及稳定 ID 读取原始数据；对象键规范化后计算 digest；revision ID 确定性生成。重复运行只核对既有快照，digest 不一致时事务失败，不覆盖原版本。
- 新增只读历史列表与指定版本读取 API；学习端仍读取原有六类业务表，本阶段不切换消费者、不提供内容编辑/发布写入、不改变学习记录。
- PostgreSQL 集成验收检查六类数量、V1 内容等价、稳定身份、重复运行幂等、历史版本读取及角色会话/世界决策/生活行动/听力答题/听写表计数前后不变。
- 迁移与基线回填为两个独立步骤：先部署加性 schema migration，再由显式受控命令执行 V1 快照回填。执行前必须备份数据库并核对目标环境；不得在未确认的生产环境自动运行。


## 固定分级阅读 CMS 接入（PR #214）

- PR #211 建立 format + passageJson + digest 稳定快照契约；原始 Passage JSON 作为字符串保存在 JSON 字段内，保留旧 JSON.stringify(Passage) SHA-256 语义。
- PR #214 复用 ReadingDocument.generation 保存当前 Lab 草稿（显式 reading-lab-draft 类型标记及乐观锁版本），复用 StudioContentReview/Event 执行审核，复用 StudioReadingPublication 创建不可变发布版本；本阶段不增加数据库表或 SQL migration。
- POST /api/cms/story/reading/lab/import-preview 只读盘点固定文章、历史训练身份数量、Digest 匹配情况、已发布版本与现有草稿，不读取答案及查词明细。
- CMS 草稿提供列表、读取、创建/更新；审核沿用通用四项检查及版本冲突保护。发布需显式确认、版本一致且审核通过；审核批准绑定精确草稿版本，后续编辑自动使批准失效；发布重试幂等。
- 当前阶段仅完成内容管理与发布持久化。学习端仍以静态 readingPassages 为主；下一阶段按 passageId + passageDigest 接入已发布版本，并保留旧静态版本回退及历史训练精确恢复。接入前不可将新出版版本视为已对学习者生效。


## Reading Lab 学习端版本解析（依赖 PR #214）

- 学习目录按 Lab 资产 ID 读取最新已发布 StudioReadingPublication；尚无出版记录时回退原静态 Passage。
- 新训练固定当前已发布版本的 Passage JSON SHA-256 Digest；恢复、查词、提交评分均按 passageId + passageDigest 解析精确版本。
- 目录、测评历史、阅读成长及诊断使用已发布版本快照；历史静态内容继续通过原始源码兼容读取。
- 发布快照解析失败时拒绝将损坏版本送入学习端；历史版本缺失时明确冲突，不使用当前新版本代替旧版本判分。
- 该变更不修改 ReadingLabSession、答案、成绩、查词或掌握度数据。PR #214 必须先合并；本 PR 以其分支为 base，按顺序集成。

## 世界事件 CMS 垂直切片 P0-C

- 互动内容目录新增「世界事件版本管理」工作台；以 StoryWorldEvent 为首个可编辑资产，其他五类继续只读。
- 结构化字段覆盖标题、分类、场景引导、2–4 个英文选择、选择结果、信任/亲密/合作变化、可选关系、前置事件选择条件、等待天数、最低信任和可选关系支线。
- 服务端严格校验字段白名单、长度、分类、数值边界、选择数量、前置事件角色/等级一致性及前置选择索引；不接受任意 JSON。
- 保存采用乐观锁并创建新修订；首次编辑时在同一事务中校验/补齐 V1 基线。历史修订内容不可覆盖。
- 审核复用通用 StudioReviewEditor 与 StudioContentReview/Event；审核对象绑定精确资产 ID + 修订版本，批准仅允许最新草稿，四项质量检查全部完成后方可发布。
- 发布只更新 CMS 修订状态及发布时间，不改写 StoryWorldEvent.content；学习端仍使用原始内容，运行时切换留给 P0-D。
- 版本比较读取两份不可变快照；恢复通过复制已发布旧版本创建新草稿，并记录 restoredFromVersion，恢复内容重新审核后才能发布。
- 决策历史只读展示，完整计数与分页上限明确；不改写 StoryWorldDecision、StoryWorldState、角色关系、章节完成或其他学习数据。
- 新增 PostgreSQL 集成测试覆盖结构校验、并发冲突、审核版本绑定、发布门禁、恢复新版本、比较结果以及源内容和历史决策快照不变。
- 新增 Chromium 桌面/移动交互验收，覆盖资产目录入口、世界事件编辑、草稿、审核、发布、版本比较、恢复和窄屏布局。

## Reading Lab CMS 内容覆盖补齐（PR #219）

- 资产目录的标题、等级、段落数、题目数和词数来自最新有效发布快照；静态源码作为无发布版本时的回退。
- 编辑器补齐内容来源、题目考查维度、原文引用，以及理解题新增/删除能力。
- 增加只读导入预演，展示历史训练、匹配当前版本数量、其他历史版本、发布版本与草稿状态；预演不读取答案或个人查词。
- Chromium 覆盖预演、元数据与题目字段编辑、新增/删除题目、草稿保存、四项审核和版本绑定发布；桌面/移动截图人工复核。


## CMS 交互架构精简：分级阅读首个切片

基于 #260、#261 已合并后的主线。实际 #1321 六张桌面/移动截图缩略评审：常驻全文表单、批量导入替换列表、重复返回入口。统一管理视图为紧凑列表/表格；单记录点击进入可编辑抽屉或大尺寸弹窗，普通短字段行内编辑，长篇内容可用沉浸式全屏，批量操作在弹窗内完成。仅保留必要审核、发布、版本和未保存提示。后续故事、互动内容、词典和审核目录逐类落实。首个切片复用 StudioDialog 的原生 modal，分级阅读表格和筛选保持挂载，编辑与批量导入在大尺寸弹窗内，移动端满屏内部滚动；原 API、版本、审核、确认与脏状态保护不变。扩展真实 Chromium 回归覆盖取消放弃、Escape、焦点恢复、筛选保留、移动端边界及既有完整流程。尚待实际 CI 及截图；未修改业务或数据库。

CI #1323（030a0f5）全部必要任务通过，Web 514/514，隔离 PostgreSQL 批次原子性/历史保护/零未解析及恢复通过；下载并解码 38 张 CMS PNG，SHA-256 全部独立，人工查看 14 张分级阅读缩略总览及理解题桌面原图。原位弹窗与内部滚动成立，但编辑至理解题或审核时顶部保存及发布反馈滚出可视范围。仅将唯一保存按钮和状态/反馈移到现有 modal 固定操作区，新增滚动后桌面与移动端可见且可点击断言；待新 CI 与截图。#262 已通过候选 CI，优先协调其合并，禁止抢占 main。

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

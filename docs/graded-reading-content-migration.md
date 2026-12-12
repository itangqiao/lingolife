# 分级阅读独立内容生产迁移方案

基线：main 36dcec371ca6a4fc7c3b997451c3a40e1c5cafde；依据 reading-lab.ts、reading-lab-content.ts、topic-vocabulary-content.ts、story-cms.ts、studio-reading-candidate.ts 与 Prisma schema。本文件为实施方案，不代表已迁移生产数据。

## 已验证的架构缺口

- 固定阅读训练通过 readingPassages 读取 longPassages 和 topicUnits 派生文章；目录、训练开始、恢复、查词、评分、成长统计和首次独立测评均依赖同一固定集合。
- 内容工作台已有 /cms/story/reading/publish，校验阅读候选、媒体及人工确认，原子创建 ReadingDocument 和 StudioReadingPublication，按 assetId + digest 幂等。但该入口发布的是普通阅读文档及工作台练习候选，未进入固定 readingPassages。
- 固定 Passage 的题目含稳定 id、focus、quote、三项 options、correct、explanation，且包含 zh、theme、source。现有 CandidateQuestion 只有 prompt、options、answer、explanation；直接转换会丢失题型/证据，不能冒充合格测评材料。
- ReadingLabSession 保留 passageId、passageDigest、等级、答题、时间、查词与捕获。passageDigest 为 JSON.stringify(Passage) 的 SHA-256，旧 ID、字段次序、字符串与题目顺序必须原样保持，否则历史恢复、有效统计或评分可能失效。

## 最小迁移路线

1. 首先加只读清点与差异报告：导出当前完整 Passage 对象、稳定 ID、既有 digest 和题目 ID；检查重复 ID、正文等价集合、证据句是否实际出现、历史会话可解析情况。只使用隔离数据库进行有写入的验收。保留固定内容读取作为兼容层。
2. 复用 Content Studio 阅读候选、现有受保护发布 API、StudioReadingPublication.candidate JSON 与 ReadingDocument；为阅读训练定义明确可选的、经校验的 lab 扩展（含稳定 passage 身份、等级、来源/主题、题型、证据、题目 ID、正确答案）。保留普通阅读发布行为；缺少有效 lab 扩展的材料不进入阅读训练目录或首次测评。需要 schema 约束时仅迁移结构，不写入普通内容。
3. 使用独立可重复 JSON 内容包导入固定教材的原始 Passage 快照。预演、人工审核、明确发布，原样保留历史 digest 与 ID；遇到冲突拒绝覆盖。原始兼容层保留，直到隔离验证证明固定内容和历史训练都能解析。内容包从源码导出后可在源码仓库之外保存。
4. 提取统一服务层（数据库已发布版本 + 旧固定集合兼容）：所有目录、训练开始/恢复/评分、查词、成长统计与正文等价检查复用同一身份及版本解析。新内容分配独立命名空间，发布新版本使用新稳定 ID 或明确版本键；历史会话按 passageId + digest 精确解析，不能用最新内容重新评分。新测评材料仍需原有正文去重和首次开始锁；新发布版本不得因 ID 变化绕过正文等价检查。
5. 将工作台生成、批量导入、审核发布接到该服务；优先支持已验证的普通阅读训练，新测评资格须额外确认题型/证据和正文去重。发布后在实际训练目录查看文章并完成答题。确认历史兼容及数据保护后，再逐步移除重复的固定内容源；不修改已执行的迁移或删除用户记录。

## P0 验收条件

- 原始 Passage 全部 ID、digest、问题 ID、正文、正确答案及题型保持一致；导入重复执行不新增重复记录。
- 原有未完成会话可以恢复，已完成会话的历史正确率、时长、捕获与成长统计一致；版本冲突保留旧记录。
- 新内容无需 Git PR、构建、重新部署或 SQL 内容迁移即可发布到真实阅读训练目录。
- 未发布候选不可见；不完整题目/错误证据拒绝进入训练，普通阅读发布兼容。
- 对相同正文重复开始首次测评仍拒绝；历史恢复、计分和实际浏览器验收通过。
- PostgreSQL 全备份及隔离恢复保留所有内容与学习关联；本机操作前单独备份。

实施顺序：先完成 #170 的 P0 故事交付，再独立处理阅读训练消费者接入。禁止提前删除固定数据、全量重写 CMS 或直接把普通阅读发布等同于分级阅读迁移完成。

## P0 第一步：只读清点

运行 `npm run reading:audit -w @lingolife/api -- /绝对路径/reading-inventory.json` 导出固定教材完整字节快照及校验报告；加 `--check-db` 聚合实际阅读会话身份、等级、digest 与数量并报告无法解析的记录。默认不连接数据库，数据库模式仅查询会话身份及计数；不导出个人答题或查词文本。目标文件必须不存在，建议放在仓库之外。重复题目 ID、相同正文、证据文本差异及无效题目分别列出，保留原始教材不做自动修正；证据报告仅是空白及规范化字面匹配启发式。原始 JSON 字符串用于保留历史 SHA-256 的属性顺序。该阶段不更改运行时消费者，不写入数据库；后续根据实际报告推进发布与版本解析。

## 发布版本接入后的只读审计校正

基线 `a0c78b4`，CI #1211 隔离数据库报告固定教材 15 篇、63 题，重复 ID、重复正文、证据及题目结构问题均为 0。4 条测试会话中 1 条显示 digest-mismatch；对照已合并的学习端版本解析及 studio-db.integration.ts，该场景包含正式发布修订后的训练会话，而旧清点仅检查静态版本。为避免将有效历史版本误判为丢失，`reading:audit --check-db` 复用 readPublishedReadingLabVersions 对经现有契约验证的不可变快照进行精确 passageId + digest + level 匹配，区分静态匹配、数据库发布版本匹配与真正未解析会话。不覆盖历史、不以最新版本替代旧版、不改变原始静态教材导出。无数据库变更。待新 CI 验证实际隔离报告；本机数据库仍未访问。

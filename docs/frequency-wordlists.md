# 通用英语词频数据层

## 主数据源：Lingevo / Open American National Corpus（OANC）

上游下载：https://lingevo.com/resources/ ，书面 CSV：https://lingevo.com/resources/oanc/oanc_wordfreq_written.csv 。
官方授权：https://anc.org/data/oanc/ 。Lingevo 明确允许使用、再分发和商业使用，要求保留双方署名；这是开放数据使用条款，并非 MIT 软件许可证。不要混用需要额外许可的 ANC Second Release。

署名：Word lists by Lingevo (lingevo.com). Contains data derived from the Open American National Corpus (OANC), https://anc.org/data/oanc/ 。

从资源页保存书面 CSV 到仓库外。无需 Python、无需新增 npm 依赖。先升级本地数据库，再预览和显式写入：

```sh
npm run db:generate
npm run db:migrate
npm run frequency:oanc -w @lingolife/api -- /tmp/oanc_wordfreq_written.csv
npm run frequency:oanc -w @lingolife/api -- /tmp/oanc_wordfreq_written.csv --apply
```

导入前校验表头、词性、整数计数、频率值、重复词头-词性，按规范化词头合并各词性计数，按总频次降序、词头字典序打破并列，取前 10000 个不同英文词头，生成十组千词区间。词头限制为 ASCII 字母及内部连字符/撇号；源词形归并依赖上游，可能仍有标注错误。每百万词频为各词性公布值之和，受四舍五入影响。原始词性及六类语域计数保存在 details JSON；不将参考词性写入个人词条，不自动推断义项、CEFR、掌握度或词族。源文件 SHA-256、方法版本、来源与许可持久化。保留原始文件；哈希证明内容一致性，不证明出处真实性。

同一快照重复执行不会覆盖学习历史。词库成员和频率快照在同一 Serializable 事务中写入；已有词库成员与预期不符时拒绝提交。来源内容改变则形成新快照，历史快照保留。数据库备份包含新表。

## 读取

- GET /api/vocabulary/frequency/snapshots：列出快照、来源、许可及词数。
- GET /api/vocabulary/frequency/queue?snapshotId=...&band=3&mode=ready&page=1：按快照、千词区间及真实掌握度筛选，每页 100 条。mode=all/new/ready；new 包含未登记或 NEW 词；ready 仅已存在释义的 NEW 词。词头精确匹配个人 Word.normalized，不将词形命中视为掌握。
- API 已接入万词速览。新词缺少释义时需要补全资料。

Lingevo 公布书面词表 31,754 行，覆盖约 390 万书面词元，偏美国杂志语体；非人工校对。该数量不是独立词头数。其他语料适配器后续增加，不与书面词频直接混排。搭配 JSON 独立导入，见下节。

## 可选旧适配器：wordfreq

保留此前的 wordfreq 3.1.1 导出与区间导入程序作为可选表层词形参考；默认使用 OANC，不依赖 Python。wordfreq 数据 CC BY-SA 4.0，代码 Apache-2.0，署名及 NOTICE：https://github.com/rspeer/wordfreq/blob/master/NOTICE.md 。旧适配器逐词 Zipf 仍存原始 JSON，暂未接入 OANC 的快照 API；后续来源使用各自许可、统计口径与适配器。

```sh
python3 -m venv /tmp/lingolife-wordfreq
/tmp/lingolife-wordfreq/bin/pip install wordfreq==3.1.1
/tmp/lingolife-wordfreq/bin/python apps/api/scripts/export-wordfreq.py /tmp/lingolife-frequency.json
cd apps/api
node -r ts-node/register src/frequency-wordlist-import.ts /tmp/lingolife-frequency.json
# 显式 --apply 才写入
```

## OANC 搭配参考

下载 https://lingevo.com/resources/oanc/oanc_collocations.json （上游资源页 https://lingevo.com/resources/），保留原文件与双方署名；完整格式由 https://lingevo.com/resources/oanc/build_oanc.py 的 REL 映射、meta 和 entries 定义。使用完整 JSON，而非裁剪后的 web 版。先升级数据库：
```sh
npm run db:generate
npm run db:migrate
npm run collocations:oanc -w @lingolife/api -- /tmp/oanc_collocations.json
npm run collocations:oanc -w @lingolife/api -- /tmp/oanc_collocations.json --apply
```
默认只预览；显式写入时创建来源快照、共享词头及按词性分组的语料记录，不创建个人 Word、WordSense 或 WordSenseCollocation，不改变任何学习状态。原始 lemma、POS、head frequency、relation、partner、joint count 和 logDice 保留；按文件 SHA-256 固定快照，重复导入核对组数与组摘要。导入有大小、关系枚举、数值及重复校验，备份导出包含新表。

GET /api/words/:id/corpus-collocations 可查个人词条的精确规范化词头，默认最新快照，可传 snapshotId 查历史版本。目标词库编辑个人词条时可展开「语料搭配参考」，按词性/关系显示关联词、原始共现次数和 logDice；支持按强度或共现频次排序，默认显示计数至少 10 的条目，可展开低频条目。短语提示按上游关系方向组合词头与搭配词，仅表示词元关联，不还原实际原句、词形、冠词或句法结构。语料未经人工校对；logDice 不是语义正确率，方向映射不等同可直接套用的表达。中文义项、例句及个人搭配收藏须独立确认，已接入速览与确认收藏流程，释义由使用者维护。

## 口语词频与 ECDICT 词典补全

```sh
npm run db:generate
npm run db:migrate
# 下载书面、口语、搭配源文件至本地，先导入词频再补词典
npm run frequency:spoken -w @lingolife/api -- /tmp/oanc_wordfreq_spoken.csv
npm run frequency:spoken -w @lingolife/api -- /tmp/oanc_wordfreq_spoken.csv --apply
# 从 https://github.com/skywind3000/ECDICT 获取基础版 ecdict.csv，保存原始 LICENSE
npm run dictionary:ecdict -w @lingolife/api -- /tmp/ecdict.csv
npm run dictionary:ecdict -w @lingolife/api -- /tmp/ecdict.csv --apply
```

口语数据按表层词形统计，最多 10000 个，可能不足十个完整区间；保留 OANC 来源、计数和独立快照，不与书面词头统计混合。ECDICT 项目 MIT 许可（https://github.com/skywind3000/ECDICT/blob/master/LICENSE），使用者保留上游完整许可并自行检查具体下载版本及第三方数据权利；项目不捆绑完整源文件。预览连接数据库只读，以现有个人词头精确匹配，冲突的规范化词头跳过。仅显式 apply 才补空白释义、音标和从中文释义显式前缀取得的词性摘要，已有人工内容保持不变；来源 pos 百分比分布及 exchange 原文作为参考保留，不自动创建具体义项或合并词形。逐词参考、来源哈希及实际补过的字段保存并进入备份；后续人工修改依然优先。

万词速览支持独立书面/口语来源、千词梯度、实时待学筛选、每批最多 100 词，以及按需展开 ECDICT 参考和语料搭配。确认理解只会把 NEW 提升至 PASSIVE；已经更高的星级保留。暂缓及确认事件均独立持久化，见下节。语料搭配收藏需要选择现有有效个人义项，确认实际短语和含义，服务器校验原始关联证据并将其保存在个人搭配。独立搭配掌握度和版本冲突检查复用现有搭配表，编辑实质内容时重新评估；不修改词头/义项掌握度。收藏可在个人义项搭配库刷新查看。实际源文件、构建、迁移与浏览器仍须验证。

## 万词学习记录与暂缓复现

- WordBreadthDecision 记录实际确认/暂缓事件、操作前后星级、复现时间；WordBreadthState 保存当前暂缓状态。两表进入数据库备份。有记录的词条受删除保护。
- POST /api/words/:id/breadth-decision {id: UUID, action: known|later}：同一请求 UUID 可重试，事务锁定词条，避免重复事件或覆盖更高星级。known 清除暂缓状态；later 只适用于 NEW 且有释义的词，连续暂缓间隔 24h、72h、168h（封顶），冷却期内不重复延长。
- GET /api/vocabulary/breadth/status：按 UTC+8 日历日提供真实操作数、去重处理词数、确认理解数、暂缓词数、实际从 NEW 升至 PASSIVE 的词数及全库到期/冷却状态；分类可重叠，合计以去重处理词为准。
- 推荐保持所选词库/语料及千词梯度，到期暂缓词优先、冷却中排除，其余按语料词频或原考试收录优先级。口语词形与书面词头不混算。批次尚未完成的页面进度不持久化，已经提交的动作会保存。暂缓是接受性词汇队列的简易复现策略，与既有 FSRS 义项复习计划独立。
- 旧 breadth-confirm 接口保留兼容，清除暂缓但不计入新事件历史；速览统一使用 breadth-decision。其他模块手动调整掌握度仍可使用原接口；已掌握词不会被暂缓队列推荐。

## 万词成长、熟词导入与阅读信息获取

- 我的词汇 → 导入欧路已认识词汇：TXT 每行一个、CSV 选择列/表头、TSV、浏览器提取 XML 的 word 元素。XML 不支持 DTD/实体；其他欧路版本导出结构需转换。必须确认来源仅包含熟词，预览报告无效行、重复、新增及升星。去重后 SHA-256 标识熟词集合，事务导入独立来源词库，NEW 提升 PASSIVE，保留更高掌握度、已有资料、义项和历史。用户已认识但空释义可保留掌握标记；不会进入需释义的训练。重复导入不覆盖后续修改。预览和确认时仅向本地 API 提交文本内容；预览不写入数据库。
- 学习进度 → 万词突破：2k/3k/5k/8k/10k 里程碑使用近似归并词头；精确词形、短语、已认识义项、搭配单列。归并使用 Lexeme.forms 及 ECDICT exchange 文档定义的 0/1 与 p/d/i/3/s/r/t（https://github.com/skywind3000/ECDICT#词形变化）；冲突、链式映射保留独立，不自动传播掌握度。编辑词族复用 #82 项目种子（10 组）和已有课程明确词族关系（另 6 组）的只读成员快照，逐成员计量；完整可编辑派生词族库仍由 #82 独立维护。主题覆盖精确匹配课程词头及表达。最新每源快照的梯度覆盖独立展示；30 日统计基于已提交学习事件，非估算词汇测评。
- 故事阅读 → 信息获取训练：复用带客观理解题的现有分级课程，新增 A2/B1/B2 原创长文（社区、消费/环境、城市政策），按个人词形覆盖率、待学词及历史作答选择；95% 为项目选材启发式。略读主旨、扫读定位与全文阅读使用同一服务端题库，训练方式持久化并分组统计，阅读时隐藏答案与解释；在可见标签页计时，返回原文继续计时。查词按文章/训练/词形去重，收藏可创建 NEW 词，已有记录不覆盖；现有词的阅读接触沿用 VocabularyEncounter。答案服务端验证并记录版本哈希。速度、覆盖、客观正确率与查词率分别展示，非正式雅思或词汇量测评。近期增长按等级、日期、训练方式及具体技能拆分，取最近 200 次有效训练，历史不同难度不混合。未完成训练仅保留开始/查词/收藏记录；不计为完成。导入的阅读文档增加全文词形覆盖分析与高频待学词定位，未知词和精确/推定覆盖独立。
- 全量数据只读预检：
```sh
npm run breadth:verify-data -w @lingolife/api -- /tmp/oanc_wordfreq_written.csv /tmp/oanc_wordfreq_spoken.csv /tmp/oanc_collocations.json /tmp/ecdict.csv
```
检查真实文件格式、快照、频率词数、搭配分组、词典匹配数和具备中文释义的词数；无数据库写入。随后按前述各导入命令在隔离数据库试跑，确认再写个人库。全量数据不随源码提交；未获得用户欧路导出，原格式需实际验收。阅读新增内容为项目原创练习，等级是目标，尚未外部人工定级。

## 阅读词汇雷达

故事阅读 → 导入 / 打开正文 → 阅读词汇雷达 → 分析全文。按本文未知词形实际出现次数取前 100，使用最新 OANC 书面词头精确排名打破并列，展示原文上下文、原型参考和已有释义。支持 10/20/30/50 词预选、手动选择、原文定位；单次保存至多 50 个词形。预估仅计算选中词形的直接覆盖收益，不预测理解率或保证掌握。

显式保存后在同一事务中创建/复用文章版本独立目标词库、收录个人 NEW 词条并保存 ReadingRadarPlan；来源正文 SHA-256、选择集合、学习前精确/推定覆盖和预计新增覆盖词次永久记录，重复保存同一集合重放原计划。可保存多个计划，同一文档版本复用词库，原有成员、释义及星级保持原样。备份包含计划表。计划历史显示最近 10 个；当前覆盖变化可能来自其他学习活动，不作为因果效果证明。已认识计划词以个人精确标记计。

计划内已有释义的 NEW 词沿用 breadth-decision、发音和暂缓机制；空白释义由用户明确补填，可采用已有 ECDICT 参考后确认。只填空白且保持 NEW，已有内容交给原编辑流程。没有完整词典时仍能收录，但缺释义词须补齐后学习。收录和预览不计为真实查词或确认学习。按原文字符偏移定位所在阅读分段。阅读雷达的覆盖统计使用与现有覆盖分析相同的词形匹配，单独记录精确与推定覆盖。

## 统一预检与导入入口

将四个原始文件保存到本地，并保留上游许可/署名。统一入口复用原有适配器，无新增依赖。默认不连接数据库，仅校验四个文件及词频覆盖，展示每源 SHA-256、中文释义命中及符合当前 2000 字符写入限制的释义数量：

```sh
npm run breadth:bootstrap -w @lingolife/api -- /tmp/oanc_wordfreq_written.csv /tmp/oanc_wordfreq_spoken.csv /tmp/oanc_collocations.json /tmp/ecdict.csv
```

确认预览、完成数据库备份与迁移后，先在隔离数据库运行同一命令并在末尾追加 `--apply`。该模式将现有个人词条与词频新词一并纳入词典预检，四个源均校验后才开始写入，依次提交书面、口语、搭配和词典事务，每个阶段输出真实结果。各阶段事务独立，失败会保留此前已成功的阶段；使用相同文件重新执行可复用快照并继续补全。现有人工资料和掌握度仍优先，禁止将预检数当作已写入或已学数量。此入口不自动联网下载，也不自动运行迁移。

## 独立万词速览路由

Vue Router 新增 `/vocabulary/breadth`（侧栏「万词速览」），直接访问时自动读取语料快照与学习状态，普通 `/vocabulary` 保留词汇管理、熟词导入等原功能。复用同一 WordsPanel，不复制批次和持久化逻辑。离开有未完成批次时提示确认，正在提交时阻止切换，已保存记录保留；未处理的批次位置仍仅在会话内。直接访问、路由唯一性及组件重建 key 由现有路由测试覆盖。生产部署需 SPA fallback。

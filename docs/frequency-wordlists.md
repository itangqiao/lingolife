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
- 本轮 API 可供万词速览调用；前端尚未接入。新词缺少释义时需要补全资料。

Lingevo 公布书面词表 31,754 行，覆盖约 390 万书面词元，偏美国杂志语体；非人工校对。该数量不是独立词头数。口语表、搭配 JSON、其他语料适配器后续增加，不与书面词频直接混排。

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

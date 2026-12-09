# 通用英语词频梯度

使用 wordfreq 3.1.1（Robyn Speer），英语 large 词表，数据 CC BY-SA 4.0、上游代码 Apache-2.0。上游版本：https://pypi.org/project/wordfreq/3.1.1/ 。完整语料署名及许可说明：https://github.com/rspeer/wordfreq/blob/master/NOTICE.md 。

## 本地生成与导入

需要 Python 3、已安装 Node 工作区依赖与已迁移的本地 PostgreSQL。生成文件放在仓库外，保留原始文件作为精确排名、来源与 Zipf 频率快照。

```sh
python3 -m venv /tmp/lingolife-wordfreq
/tmp/lingolife-wordfreq/bin/pip install wordfreq==3.1.1
/tmp/lingolife-wordfreq/bin/python apps/api/scripts/export-wordfreq.py /tmp/lingolife-frequency.json
cd apps/api
node -r ts-node/register src/frequency-wordlist-import.ts /tmp/lingolife-frequency.json
# 检查预览与摘要后才执行写入：
node -r ts-node/register src/frequency-wordlist-import.ts /tmp/lingolife-frequency.json --apply
```

默认预览不连接数据库。显式 apply 复用现有批量快照词库事务，新增缺失词条和成员关系，保留已有释义、词性、音标、星级、学习历史及当前目标词库。十个独立区间每组 1000 个词形；版本、区间和 SHA-256 快照摘要保存在词库名称中，同一快照可重复执行。改变源数据会生成新快照；不会覆盖旧词库。生成文件不会随代码提交。

## 统计口径与限制

- 先按上游频率列表顺序过滤仅含 ASCII 小写字母的单词，保留前 10000 个不同表层词形；排除数字、标点、短语。允许专名、缩写、复数和动词变形，因此不能解释为 10000 个唯一词头、词族或已掌握词汇。
- rank 为筛选后的顺序，sourceRank 为上游列表顺序，Zipf 为来源估计。相同频率可能有并列，排序不是 CEFR 难度。
- 本轮数据库保存千词区间成员和快照摘要；逐词精确排名与 Zipf 仍保存在导出 JSON 中。后续增加独立词频元数据模型及查询排序，再接入万词速览。
- 新词缺少词义时保持待补资料；不自动填入未经核验的释义、音标或星级。可在目标词库查看并人工维护。
- 导入器校验格式、数量、版本、重复词形、排名、数值范围和快照指纹；不能仅凭 JSON 自报版本证明文件来自真实上游，须使用固定版本生成器。
- 项目内未捆绑源数据。分发导出的衍生数据时保留上游署名、完整 NOTICE、CC BY-SA 4.0 许可与本项目过滤说明。

# 英美 IPA 发音参考导入

## 来源

固定上游： https://github.com/open-dict-data/ipa-dict/tree/972cd67dd5f96bc5660e28070cde26e3928abcd7

- en_UK.txt：RP，源于 ipacards（上游注明 GPL 3.0）。
- en_US.txt：GA，基于 cmudict-ipa 与 syllabify（上游注明 MIT）。
- 上游 README 列出各数据集不同的许可与归属；仓库不包含上述数据文件。个人本地使用时保留完整原始许可及归属；如再分发数据或派生物，应先满足相应上游许可证（包括 UK 数据的 GPL 条款），不要仅依据 ipa-dict 仓库的通用 MIT 许可证。

## 本地操作

先完成项目依赖安装及 Prisma 迁移/生成。下载固定版本的原始文件（不要编辑文件内容或换行）：

```sh
mkdir -p /tmp/lingolife-ipa
BASE=https://raw.githubusercontent.com/open-dict-data/ipa-dict/972cd67dd5f96bc5660e28070cde26e3928abcd7
curl -fL "$BASE/README.md" -o /tmp/lingolife-ipa/README.md
curl -fL "$BASE/LICENSE" -o /tmp/lingolife-ipa/LICENSE
curl -fL "$BASE/data/en_US.txt" -o /tmp/lingolife-ipa/en_US.txt
curl -fL "$BASE/data/en_UK.txt" -o /tmp/lingolife-ipa/en_UK.txt
npm run pronunciation:import -w @lingolife/api -- /tmp/lingolife-ipa
```

默认只读预览；输出解析条数、跳过格式异常条数、现有共享词头匹配数和可补个人空音标数。确认后执行：

```sh
npm run pronunciation:import -w @lingolife/api -- /tmp/lingolife-ipa --apply
# 可选：同时填写空的个人音标摘要
npm run pronunciation:import -w @lingolife/api -- /tmp/lingolife-ipa --apply --fill-empty
```

导入只使用已经存在的共享词头，逐行保留原始读音变体。新词添加后可重新运行；相同来源行重复导入跳过。词形不精确匹配或出现歧义则跳过。批量补全采用英美标签与全部变体，超过 200 字符的摘要留给人工；原有非空音标、个人义项、星级和复习历史均保留。参考词表的 IPA 属于外部数据，部分由规则或自动处理产生，并不证明具体义项的发音已经人工核实。完整参考记录纳入数据库导出；导出包含第三方参考数据，分享导出时同样需遵守其许可。

暂未加入发音音频、义项级读音映射或字段修改历史。

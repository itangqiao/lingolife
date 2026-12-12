# 依赖安全 P0
基线：main 6084533；#270 4e24a8c 的 5 份依赖清单及锁文件与基线完全一致。安全修复独立分支，#270 的全媒体业务代码冻结。真实只读审计：https://github.com/itangqiao/LingoLife/actions/runs/49026809987，产物 16639285962；完整/omit=dev 均 24（23 high、1 critical），13 条独立公告。原始锁 SHA256 3f63b5fc69392b9269fdaa024e8cece5f40589c7a06fe46f1df77f19c733b9d0。
 
P0：AWS SDK S3 3.926.0 -> 3.1188.0，xml-builder 3.921.0 -> 3.972.45，fast-xml-parser 从 npm 解析的候选依赖树移除；独立候选 audit 24 -> 5，critical -> 0（19 个依赖节点消失于告警）。官方 SDK release 2026-12-09；不强制覆盖 XML 内部依赖。实际路径 studio-generated-s3.ts 的 S3 响应处理，默认 local，S3 需显式启用。真实 Garage 回归继续使用工作区锁定 SDK（原测试另装旧版本已移除）。
 
P0：浏览器 BanksPanel.vue 用户选择 XLS/XLSX 文件后调用 XLSX.read（20 MiB 限制）及 sheet_to_json；0.18.5 受 GHSA-4r6h-8v6p-xvw6、GHSA-5pgg-2g8v-p4x9 影响。改为 SheetJS 官方 CDN https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz，锁定完整性；独立候选 audit 24 -> 23。新增真实 XLS/XLSX 双格式、首表、中文/IPA、重复词与多行例句回归。官方安装说明 https://docs.sheetjs.com/docs/getting-started/installation/nodejs/。
 
两个独立 npm 生成锁文件的版本差异无交集；将精确候选记录合成，348 个 lock packages（基线 419），合成 Git blob 14502c8ad8d213821d7a3114b306277756022438、SHA256 31a4e2a1b15dd346944f6e9e32575394bf9fc72d512d489577a6f50116eb9998；与独立下载的候选产物合成结果相同。组合审计、npm ci、L3、真实 Garage 及实际 Excel 回归尚待本次 CI。
 
P1：prisma 6.19.3、@prisma/config、deepmerge-ts 7.1.5、effect 3.21.0 四个受影响节点（GHSA-ggr8-5vv4-36mx、GHSA-7589-6fvf-x4pw）。prisma 为 packages/db devDependency，但 npm omit=dev 审计仍保留这些节点；需要核对实际依赖路径及运行时可达性。npm 建议 prisma 7.10.1，跨主版本，数据库及历史数据风险高，独立评估；禁止 audit fix --force。组合候选预计仅剩四节点，待实测。未操作正式数据库/媒体。未经授权保持所有专项 Draft，不合并。安全 PR 通过后需将其与 #270 合成实际联合树，重新验证全媒体和 Chromium，再考虑正式部署。

## Prisma 6 精确兼容修复及零告警门禁
#272 aca13bf 独立 CI #1353、Garage #13、audit #1 全通过，516 前端测试含真实 XLS/XLSX。#273 c5c7093 的 CI #1354、Garage #14、组合 audit #2 全通过，下载证据 16641391700，真实音视频、字幕与历史 URL 回归通过。
候选 #2（49031745829）因 npm 保留旧 lock 而失败；#3（49034046671，61950c7，job 150824548910）定向重新解析后全部通过。原始产物 16641554522，ZIP SHA256 30920231a3d2ba618aa3f50a11adef74994ff81798a957b9009bdafc8f825f55。原始 all/production JSON 均 0 告警。仅两个 lock 记录变化：deepmerge-ts 7.1.5 -> 8.0.2，effect 3.21.0 -> 3.22.1；Prisma、Client、Config 6.19.3 保留。348 lock packages 不变。根 manifest 仅增加 @prisma/config@6.19.3 定向 overrides。精确 artifact package-lock Git blob 42ac8fed573d5154cf7bff7de513db0252915272、SHA256 5cc6e008208132c4824dbeac40ce69d8c5ccb81a4e376d49f4eb7b37e9d0b553；根 manifest blob c072cf4f3db63c497c51372b571c5051be0d977d。正式提交前 Git blob 一致性校验通过。实际 npm ci、generate、validate、API build、130 migrations、重复 deploy、36 seeded chapters、词汇/阅读/CMS 历史保护通过；隔离数据库 5 阅读 sessions（3 static、2 published、0 unresolved），完整 pg_dump/restore 对比一致（50 revision、28 completion、28 linked、108 reading document、187 word、5 session、2 publication）。以上仅为隔离测试证据。移除旧 Prisma 告警豁免，完整/生产 audit 均要求 0。Prisma 6 兼容覆盖属于临时受控方案，长期升级独立评估；不承诺未来无漏洞。业务及正式数据未变更，禁止合并。最终 #272/#273 新树 CI 待验收。

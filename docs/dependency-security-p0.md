# 依赖安全 P0
基线：main 6084533；#270 4e24a8c 的 5 份依赖清单及锁文件与基线完全一致。安全修复独立分支，#270 的全媒体业务代码冻结。真实只读审计：https://github.com/itangqiao/LingoLife/actions/runs/49026809987，产物 16639285962；完整/omit=dev 均 24（23 high、1 critical），13 条独立公告。原始锁 SHA256 3f63b5fc69392b9269fdaa024e8cece5f40589c7a06fe46f1df77f19c733b9d0。
 
P0：AWS SDK S3 3.926.0 -> 3.1188.0，xml-builder 3.921.0 -> 3.972.45，fast-xml-parser 从 npm 解析的候选依赖树移除；独立候选 audit 24 -> 5，critical -> 0（19 个依赖节点消失于告警）。官方 SDK release 2026-12-09；不强制覆盖 XML 内部依赖。实际路径 studio-generated-s3.ts 的 S3 响应处理，默认 local，S3 需显式启用。真实 Garage 回归继续使用工作区锁定 SDK（原测试另装旧版本已移除）。
 
P0：浏览器 BanksPanel.vue 用户选择 XLS/XLSX 文件后调用 XLSX.read（20 MiB 限制）及 sheet_to_json；0.18.5 受 GHSA-4r6h-8v6p-xvw6、GHSA-5pgg-2g8v-p4x9 影响。改为 SheetJS 官方 CDN https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz，锁定完整性；独立候选 audit 24 -> 23。新增真实 XLS/XLSX 双格式、首表、中文/IPA、重复词与多行例句回归。官方安装说明 https://docs.sheetjs.com/docs/getting-started/installation/nodejs/。
 
两个独立 npm 生成锁文件的版本差异无交集；将精确候选记录合成，348 个 lock packages（基线 419），合成 Git blob 14502c8ad8d213821d7a3114b306277756022438、SHA256 31a4e2a1b15dd346944f6e9e32575394bf9fc72d512d489577a6f50116eb9998；与独立下载的候选产物合成结果相同。组合审计、npm ci、L3、真实 Garage 及实际 Excel 回归尚待本次 CI。
 
P1：prisma 6.19.3、@prisma/config、deepmerge-ts 7.1.5、effect 3.21.0 四个受影响节点（GHSA-ggr8-5vv4-36mx、GHSA-7589-6fvf-x4pw）。prisma 为 packages/db devDependency，但 npm omit=dev 审计仍保留这些节点；需要核对实际依赖路径及运行时可达性。npm 建议 prisma 7.10.1，跨主版本，数据库及历史数据风险高，独立评估；禁止 audit fix --force。组合候选预计仅剩四节点，待实测。未操作正式数据库/媒体。未经授权保持所有专项 Draft，不合并。安全 PR 通过后需将其与 #270 合成实际联合树，重新验证全媒体和 Chromium，再考虑正式部署。

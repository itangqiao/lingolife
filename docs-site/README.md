# LingoLife 独立文档站

首轮候选：FumaPress 1.6.0 / Fumadocs 16.16.2（参考 RustFS 同版本），独立 Node 24 与 npm 依赖，默认仅本机访问。源文件清单见 scripts/sync.mjs，构建只生成 content/；原文档仍在仓库原位置。首轮只发布核心资料，不自动包含内部交接记录、运行日志、私有数据或未列入清单的文件。

## 本地验证

正式锁文件已从实际 npm ci 验证的 CI 产物精确入库；后续构建使用 npm ci，不再自动解析依赖。

```sh
cd docs-site
npm ci --workspaces=false
npm run build
npm start
```

打开 http://127.0.0.1:3102。修改原 Markdown 后重新构建。桌面验收：主页、侧栏文档、搜索；截图由 CI 归档。现阶段尚未完成 CI、锁文件、截图或 Mac 实机验收。当前执行环境 npm registry DNS EAI_AGAIN，CI 首次解析候选后才可冻结依赖。

## 容器部署（锁文件验收后）

```sh
npm run sync
docker build -t lingolife-docs:local .
docker run --rm -p 127.0.0.1:3102:80 lingolife-docs:local
```

1Panel 可将同一静态产物 dist/public 部署为独立站点，默认保留私有访问边界；无需业务数据库、业务 API 或迁移。首次候选不进行公网部署。

## 首轮实际 CI（2026-12-13）

Run 49021516022：npm ping、独立锁候选 16637086414、npm ci、8 篇原文同步通过；静态构建失败，未生成截图。已下载候选 ZIP，核对结构为 lockfileVersion 3、448 条 packages 记录、Waku 1.0.0-rc.1 嵌套在 FumaPress 下。修复 Vite 父级 PostCSS 配置继承及 Waku 根解析，显式对齐 React/RSC 19.3.1（首轮实际 peer 警告）；新依赖需重新生成锁文件，旧候选不可直接作为正式锁。增加相对链接点击及容器 HTTP 验收；尚未验证新候选。保持 Draft，不部署公网。

## 第二轮实际 CI（2026-12-13）

Run 49022115177：依赖解析、npm ci、静态构建、Chromium 安装均成功；真实 1440px 浅色首页已下载复核，左侧导航、正文及右侧目录正常。正文相对链接导航请求带 .md 后缀，RSC 返回 404，导致目标页断言超时；搜索和 Docker 尚未执行。修复生成期 Markdown 链接映射（保留原文、锚点和发布白名单）。精确锁候选 16636199736（449 条 packages、registry npmjs.org），ZIP 及原始文件 SHA-256 已核验：`d4543424d348b9adafaeb5220ce6b59b889cf019c8b2ad4ed613015fdb954a4b`；Git blob `7e043ae6d1479f6c7b1fb337efa5ebcba5a7ae22`。本环境已取得原始文件但连接器写入接口仅接受文本/base64 参数；临时只读 CI 步骤从固定 run 下载原产物、校验哈希并提供公开依赖元数据的字节交接，不重新解析依赖；正式锁入库后删除临时步骤及 actions:read 权限。当前新修复仍待验收，保持 Draft。

## 第三轮实际 CI（2026-12-13）

Run 49022819775：精确锁 SHA-256/Git blob 校验、npm ci、静态构建、原 Markdown 相对链接均通过。真实 Chromium 首页截图已复核（artifact 16637102637，ZIP SHA-256 验证通过）；原正文链接已实际打开源码目录页，回到首页后项目文档文件夹折叠，产品方向链接未出现导致测试超时。按实际截图补充展开文件夹操作，保留原侧栏、搜索和无 pageerror 断言；Docker 待验证。

锁文件原始字节通过已校验 CI 日志转移，Git blob `7e043ae6d1479f6c7b1fb337efa5ebcba5a7ae22` 与候选一致，SHA-256 `d4543424d348b9adafaeb5220ce6b59b889cf019c8b2ad4ed613015fdb954a4b`。本次正式提交锁文件，删除临时 artifact 下载、base64 日志及 actions:read 权限。最新提交仍需正常 CI；保持 Draft，未合并及未公网部署。Mac/1Panel 实机未验证。

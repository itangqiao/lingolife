# 媒体对象存储专项（P0）
 
## 决策与边界
 
已确定采用 S3 兼容接口；Garage 为优先验证方案，RustFS 为备选。Mac 先部署独立 Compose，未来 1Panel 复用同一服务。单节点无冗余，须有独立备份。当前提交只提供部署试点，不切换业务存储、不改数据库、不迁移或清理原文件。
 
基线 main 856464a；开放 #262（API 模块拆分）、#263（CMS 阅读弹窗）。避免编辑其共享模块，后续接入前重新核查最新 main。现有 `compose.yaml` 仅含 PostgreSQL，保持独立。
 
## Mac 启动
 
前提：Docker Engine/Compose、openssl、至少 20 GB 可用磁盘；确认本机 3900/3903 端口未被占用。镜像固定为官方文档所列 dxflrs/garage:v2.6.0，ARM64 manifest 与真实启动仍须本机核验。默认数据目录在 checkout 外，包含元数据、对象数据、配置和初始化密钥。仅本机回环地址开放 S3 与管理接口。
 
```sh
docker buildx imagetools inspect dxflrs/garage:v2.6.0
bash deploy/garage/up.sh
export GARAGE_STATE_DIR="$HOME/.local/share/lingolife-garage"
docker compose -f deploy/garage/compose.yaml exec garage /garage status
docker compose -f deploy/garage/compose.yaml exec garage /garage bucket info lingolife
docker compose -f deploy/garage/compose.yaml stats --no-stream
```
 
重复运行 up.sh 保留原配置。状态目录缺失或不完整时先确认备份，禁止重新初始化已有对象。默认初始化凭据用于试点；正式应用应通过 Garage 管理端创建仅授权 lingolife bucket 读写的独立密钥，禁止使用管理令牌或其他项目密钥。凭据存放于本机受保护文件/服务端环境，不提交到 Git、不输出到日志。管理端只允许本机或安全隧道访问。
 
## 后端迁移切片（待实现）
 
现有 `apps/api/src/modules/studio/media/studio-media.ts` 负责本地目录扫描、路径校验、图片指纹与引用目录；`studio-image-generation.ts` 写入 public/media/story/generated，并读取参考图。场景、阅读插图、系列参考图引用旧 /media/story/ 路径；StudioMediaMetadata 以 path 为主键。不得直接改写历史版本 payload 或直接替换路径。先引入服务端存储适配层，使用 AWS SDK v3，显式 endpoint、region、path-style 及凭据，流式读写，保留旧 URL 解析与本地回退。只使用经 Garage/RustFS 实测的 S3 子集，业务元数据、引用与版本安全由 PostgreSQL 管理。
 
P0：先在隔离 bucket 做 Put/Get/Head/List/Delete、Range、SHA-256、拒绝未授权访问、容器重建与备份恢复；再接入 AI 图片写入及参考图读取；逐个迁移素材消费者，验证历史引用。复制前生成清单，复制后校验字节数与 SHA-256，切换前核对数据库引用；原文件保留至明确批准清理。禁止把密钥或对象路径直接当作授权。
 
## 资源及迁移验收
 
在相同 ARM64 Docker 环境分别测试 Garage 与 RustFS，记录镜像解包占用、空闲/批量写入/并发读取内存峰值、CPU、物理磁盘增量、回收后的资源；区分容器与 Docker VM 开销。以实际测量决定最终保留服务。2 GB 为此前预算而非已测内存或强制限制，20 GB 为可用空间预算而非硬配额。生产单节点需独立恢复演练。
 
未来 1Panel 使用独立编排及持久化目录；容器化 API 接入共享私有网络，S3 endpoint 按实际网络修改，管理端禁止公开暴露。通过 S3 工具复制对象并校验哈希，独立保存 PostgreSQL 逻辑备份及对象清单，维护窗口内冻结写入确保备份对应同一状态。备份 Garage 配置、元数据和对象原文件；物理备份使用一致的停机快照，不能仅复制 data。恢复到独立环境验证后切换。
 
## 证据
 
- 上游参考：https://github.com/deuxfleurs-org/garage/blob/main-v2/doc/book/quick-start/_index.md
- 上游参考：https://github.com/deuxfleurs-org/garage/blob/main-v2/doc/book/cookbook/real-world.md
- 本次仅创建部署与交接材料；实际 Mac Docker、S3、数据库和浏览器测试待执行，未声称通过。

## 第二阶段：独立 AWS SDK 验证（待 CI）
 
#265 已合并，CI #1325 通过；#262/#263 已合并。新分支基于 b9ea274，仅提交验证脚本及隔离 CI。Docker Hub v2.6.0 ARM64 压缩镜像 25.79 MB。新初始化 key 使用 GK + 24 hex 的传统格式，原凭据保持不变。上游单节点 default-bucket 初始化授予 owner/create-bucket，不能作为正式业务最小权限凭据。
 
在独立 Linux Runner 执行 `bash deploy/garage/verify.sh`；专属临时 Compose project、随机对象前缀、临时数据及临时 npm 安装，清理仅针对该次试点。需空闲 3900/3903 端口。真实验收覆盖生成 PNG 样例的 Put/Get/Head/List/Range/哈希/无效密钥/容器重建/Delete。AWS SDK v3 顶层版本固定为 3.926.0，仅用于试点，间接依赖尚未锁定。此脚本不会调用付费图片服务，也不会修改 LingoLife 正式素材目录。
 
当前环境没有 Docker、无法访问 Mac，npm registry 无可用连接，无法生成可靠的应用 workspace lockfile。正式依赖、AI 图片生成写入及参考图读取、历史 URL HTTP 服务和数据库引用仍待实现，需在可联网环境生成并审查 package-lock 后同步接入。禁止在旧静态媒体 URL 尚不能读 S3 时切换生产写入。

## 第三阶段：真实验证与图片存储接口（#266）
 
Garage verification #1（49020101907，job 150779418006，b5f02c1）真实通过：arm64/amd64 manifest、Put/Get/Head/List、Range、SHA256、错误凭据、重建持久化及 Delete。小样本 docker stats 8.324 MiB / 0.01% CPU；清理后 meta 1.7M、data 8.0K。非 Mac 实测，不代表峰值或恢复验收。无需重跑该已通过树。
 
本次提取 StudioImageStorage，生成与参考图链路使用同一接口，默认本地实现保持路径、权限检查、费用确认和写入语义。对象组合接口仅在明确注入时生效，历史本地文件仅在对象确认为缺失时回退；错误传播，避免掩盖服务故障。测试使用内存 transport 与真实临时本地文件，不冒充 S3 集成验收。
 
当前执行环境实际 npm view 返回 EAI_AGAIN，Docker 缺失；新增一次性只读权限锁文件候选 workflow，联网 npm 生成 workspace package-lock 并 npm ci 验证，输出 artifact 和公开依赖 delta，待核对并提交真实 lock 后删除该临时 workflow。正式 S3 transport、HTTP 历史 URL、CMS 目录扫描与校验必须作为同一启用门禁，暂不打开对象写入，避免历史图片消失。无 schema、数据迁移或原文件删除。

## 第四阶段：正式依赖与生成图片纵向切片
#1330、Garage #2、Lock candidate #1 均通过；锁候选 artifact 16635374431，job 150780765329。根据 CI 输出的完整 103 项增量恢复 419 个 lock packages，现有依赖版本未升级；新 SDK 固定 3.926.0。删除临时锁生成 workflow，后续以正式 npm ci 验证。
 
新增可选 LINGO_MEDIA_PROVIDER=s3，默认 local。此切片仅对 /media/story/generated/<uuid>.png 启用对象存储，保留所有其他本地素材以及原 URL。新对象强制 PNG、SHA256 和条件写入；读取校验大小和哈希，明确不存在才回退历史文件，权限/连接/完整性故障返回错误。CMS 扫描合并两处目录；对象扫描失败标为不完整。Vite dev/preview 在 S3 模式将 generated 路径代理到 API，生产 OpenResty 须配置同路径路由到 API。Bucket 仍私有。正式启用前确认现有本地 generated 文件无冲突、专用权限及备份恢复；本次无迁移、无删除历史文件。尚未进行大文件、Mac 资源与实际迁移恢复验收。
 
新增独立真实 Garage 应用测试（仅使用测试 PNG 和模拟 AI 响应，无实际模型费用），覆盖生成、参考图、条件写入、HTTP 访问、CMS 列表与指纹、旧本地文件和缺失对象。运行结果以新提交实际 CI 为准。其他媒体类型的独立存储仍待后续切片。

## 第五阶段：Garage 条件写入兼容缺陷
897be82 的 Garage #3（49020901714，job 150782038022）实际 npm ci、基础 S3 和容器重建通过，但应用集成测试第 41 行重复 PUT 未拒绝，故完整链路尚未通过。Garage v2.6.0 实测没有提供本次依赖的 If-None-Match 原子创建语义。修复为单 API 进程内按 endpoint/bucket/key 互斥、HEAD 存在性检查、保留条件头、写后原字节读取校验。真实回归测试使用不同字节尝试覆盖，并从同一进程的两个适配器同时写入新 key。该保障仅适用于单写入进程、独占 generated/ 前缀；跨进程/外部 S3 客户端写入不具备原子保护。禁止多副本写入及直接覆盖对象，迁移与备份恢复须停写、隔离运行。迁移前必须通过应用链路及恢复验收。没有修改数据库或删除用户素材。

## 第六阶段：迁移与联合恢复切片
e166842 的 #1335 和 Garage #4（49021154849，job 150782840453）全部通过，真实测试证明重复与同进程并发保护、生成/参考图、CMS 及历史 HTTP URL；小样本内存 6.98 MiB。#267 已合并 main 4958392，变更文件无重叠；按最新树集成，保留分级 CI。#268/#269 无共享文件修改。
 
迁移工具仅处理当前运行时支持的 generated/<uuid>.png；其他图片、音频及视频继续保留原目录并单独备份。必须停止 API、CMS 与所有直接写 Bucket 的进程，确认本地源目录/目标私有 Bucket/备份目的地。先 dry-run 再显式 --apply，所有条目预检哈希与目标冲突，同内容跳过，不同内容拒绝；原文件永久保留到用户另行批准，历史 URL 不变。失败可能已复制部分对象，可在停写条件下安全复跑；绝不自动删除。备份生成独立目录与 manifest.json；缺少 manifest 的目录属于未完成备份。恢复先预检再复制，不覆盖冲突。
 
从 apps/api 执行（先配置服务端 S3 环境，确认停写后设置 LINGO_MEDIA_MAINTENANCE=writers-stopped）：
 
```sh
node -r ts-node/register ../../deploy/garage/media-recovery.ts migrate /absolute/path/to/legacy/media/story
node -r ts-node/register ../../deploy/garage/media-recovery.ts migrate /absolute/path/to/legacy/media/story --apply
node -r ts-node/register ../../deploy/garage/media-recovery.ts export /absolute/new/backup/objects --apply
# 先配置独立恢复 Bucket，再预检：
node -r ts-node/register ../../deploy/garage/media-recovery.ts restore /absolute/backup/objects
node -r ts-node/register ../../deploy/garage/media-recovery.ts restore /absolute/backup/objects --apply
```
 
联合备份正式操作：停写后完整 pg_dump -Fc、上述对象导出、所有尚未迁移的本地媒体目录副本；备份凭据/配置独立加密保存，不提交 Git。恢复到独立数据库与 Bucket，校验历史引用及原文件，再由用户授权切换；本轮未执行生产迁移。CI 新增真实 Garage 的复制、冲突、幂等、篡改拒绝及独立 Bucket 恢复；同一轮真实 PostgreSQL 临时容器用引用 fixture 做 pg_dump/pg_restore，并对恢复对象重新读取核对 SHA256。fixture 联合演练不代替主 CI 的完整项目数据库恢复，也不代表正式 Mac 数据已备份。正式备份的全部历史本地文件及真实库联合恢复待 Mac 实机验收。

## 联合恢复启动时序修复
b15eef1 的分级 CI #1339 全部通过；Garage #5 (49022258938, job 150786442221) 的生成、参考图、迁移、幂等、冲突、原文件保留、篡改拒绝、独立 Bucket 恢复均通过。联合恢复脚本在 PostgreSQL 初始化期间 socket 消失而失败，符合镜像临时 socket-only server 停止、正式服务启动的竞争时序。改为 TCP 127.0.0.1 上实际 SELECT 1 验证，超时明确失败并输出隔离容器日志。仅修复该失败；尚未扩展媒体类型、执行正式 Mac 迁移或删除原始文件。

## 全媒体存储与 Mac 只读预检
#266 已合并至 main 90e9363；9f27496 的 #1341 和 Garage #6 (49022862100, job 150788378126) 均通过，日志确认正式 TCP 就绪、真实 PostgreSQL fixture dump/restore 与恢复 Garage 对象哈希一致。本独立 Draft PR 扩展同一 S3 客户端、单进程写入租约及原路径，图片、GIF、音频、视频、SRT/VTT 纳入允许清单，其他文件、隐藏路径和符号链接保留原处并报告跳过。每个对象 512 MiB 上限，原 UUID 生成 PNG 仍 12 MiB；更大文件暂需独立 multipart 策略，不自动迁移。允许清单是字节存储规则，不验证音视频编解码合法性。
 
启用 S3 后 /media/story 全路径通过 API（Vite dev/preview 已配，生产反代需同样配置）；对象确认缺失时本地回退，服务异常返回 503 或终止流。远端读取支持 GET/HEAD、单 Range、206/416，完整流校验 SHA256，部分流校验范围和长度（不声称验证整文件 SHA256）。大文件迁移、备份和恢复使用流；停写仍是硬性运维前提，源数据保持不变，冲突不覆盖。默认 local，实际启用前完成本机备份与验收。
 
`bash deploy/garage/preflight.sh` 在 Mac 仓库内执行只读检查，需要已安装工作区依赖；不启动服务、不拉镜像、不访问数据库/对象写接口。输出 git 状态、架构、Docker 状态、端口、磁盘以及全媒体本地清单。现有 media-recovery CLI migrate/export/restore 扩展为全媒体，默认 dry-run（export 需 --apply）；新 inventory 子命令无需 S3 配置。原 generated-only 验收保留，未进行生产操作。新增真实 Garage 测试使用字节 fixture、13 MiB 视频流与 Range、HEAD/416、全媒体备份恢复；不是实际 codec 播放验收。当前提交待真实 CI，Mac 本机执行及真实数据库联合恢复仍待完成。其他目录、内置 SVG 和数据库引用不修改。

## 全媒体编译兼容修复（#270）
82cfc8b 的分级 CI #1344 与 Garage #7 在 studio-media-recovery.ts 119/167 行 TS2322 失败；@types/node 的 createReadStream flags 类型要求 string，数字 O_NOFOLLOW 组合不能直接传入。改为 fs/promises.open 数值 flags，再通过 FileHandle.createReadStream 创建流，finally 关闭句柄，保留禁止跟随符号链接及流式复制语义。基础 S3、API 两组测试与前端浏览器验收已通过；完整编译及真实全媒体验收待本次新树验证。未执行正式数据迁移、删除或合并。

## 全媒体真实传输通过、隔离清理修复
提交 e01f104 的 Garage #8（49024489618，job 150793687383）日志确认 AI/参考图/CMS、原生成图迁移、PostgreSQL 联合恢复、13 MiB 视频流、单 Range/HEAD/416、全媒体迁移及独立备份恢复全部通过；最后清理临时 Garage block 文件因权限失败，工作流整体仍为 failure。仅修复临时测试目录清理：独立 mktemp 路径、先停止专属 Compose、普通删除失败时仅在 Linux GitHub Runner 的 RUNNER_TEMP 本轮创建的目录内允许 sudo fallback，开发机保留失败现场，不对正式素材或正式状态目录提权或删除；保留原测试退出状态。Mac 只读预检补充目标磁盘、现有镜像架构/大小及现有 Garage 容器统计、禁用 Git 可选锁、显式 TS 配置。隔离 CI 新增只读脚本的 Linux 执行检查（不代表 Mac 实测）。真实编解码 Chromium 验收待两项门禁整体通过后实施。

## 预检依赖安装顺序修复（#270）
b93b845 的 Garage #9（49024774746，job 150794610955）完成 Shell 语法、Git、架构、Docker 与磁盘检查，但在 npm ci 前调用素材 inventory，实际报 Cannot find module 'ts-node/register'；清理回归尚未执行。仅调整 CI 顺序，复用同一次 npm ci 后执行预检，保留只读脚本及清理逻辑原样。真实播放专项仍以新树门禁通过为前提。

## 真实编解码与浏览器专项（#270）
65547f1 的分级 CI #1347 与 Garage #10（49024926067，job 150795108284）全部通过；实际日志确认素材只读预检、全媒体传输/恢复、PostgreSQL fixture 联合恢复和隔离临时目录清理。继续复用 Playwright 1.57.0、已安装 Chrome、1440×960 浅色桌面，FFmpeg 生成隔离 8 秒 MP3/WAV 与 H.264 MP4/VP8 WebM、VTT/SRT；通过真实 Garage、正式媒体 HTTP middleware、保留旧 /media/story URL 的 fixture 页面，验证播放时间推进、视频解码帧、实际滑块拖动、seeked、活动 VTT cue、继续播放、浏览器实际 206 Range、SRT 下载和本地 WAV 回退。截图与 JSON 证据仅保存合成样例，上传 7 天。SRT 原文件通过 HTTP 验证，浏览器原生 track 使用 VTT；本次不是完整学习 UI、实际用户媒体或物理音响验收。Mac 实机仍待执行，默认 local、无正式素材删除或迁移。新增浏览器验收尚待本次新树实际 CI。

## Chromium 编码工具准备修复（#270）
324b2f7 的 Garage #11（49025373571，job 150796548495）在 Prepare existing Chromium tooling and codec fixtures 步骤的 command -v ffmpeg 退出，Runner 缺少编码工具；npm ci 与只读素材预检已通过。仅增加 Ubuntu CI 条件安装 ffmpeg 和版本输出，复用已安装工具时跳过安装。真实播放及截图尚未生成，业务存储代码保持不变。npm ci 日志另有依赖审计告警（23 high、1 critical），需要独立核对具体依赖与影响范围，本轮未改动锁文件或盲目升级。

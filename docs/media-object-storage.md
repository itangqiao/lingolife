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

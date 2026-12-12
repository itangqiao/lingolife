# 源码目录与职责

先按业务功能找代码，再按组件、规则或基础设施定位。只把确实跨功能复用且不携带业务状态的代码放到共享目录。

| 位置 | 放什么 |
| --- | --- |
| `apps/web/src/main.ts`、`App.vue` | 启动和根组件 |
| `apps/web/src/app/` | 路由、应用导航、路由状态及全局样式 |
| `apps/web/src/features/<feature>/` | 功能专属的页面、组件、组合函数和规则；例如 `breadth`（万词速览）、`story`、`vocabulary`、`progress` |
| `apps/web/src/features/studio/` | 内容工作台，按 `catalog`、`interactive`、`media`、`production`、`reading` 细分 |
| `apps/web/src/shared/` | 跨功能的基础组件、通用工具及样式；不依赖 `features/` |
| `apps/web/tests/` | Web 单元和组件契约测试，保持原来的 Node 测试入口 |
| `apps/api/src/modules/<domain>/` | 按领域归档 controller、查询与规则；单元测试与业务文件相邻，大域再拆子目录 |
| `apps/api/src/infrastructure/`、`shared/` | 基础设施（如 Prisma 注入）和无业务归属的公共工具 |
| `apps/api/src/main.ts`、`module.ts`、`routes.ts` | API 启动、Nest 装配及旧聚合路由入口 |

新增功能优先加入现有业务目录，避免再向 `src/` 根目录堆组件。模块只在确有独立职责时新增子目录，不为一两个文件空建多层目录。Web 的 `features/` 可引用 `shared/`，反向引用会让通用代码绑住某个功能，应避免。API 的目录边界不等于已拆分 Nest 运行时模块；旧路由、注入关系和业务逻辑保持不变，后续可按独立功能逐步退出聚合路由。

原有 npm 命令、浏览器 URL、API 路径、数据库 schema 和 migrations 保持不变。API 单元测试由 Node 递归发现，CI 两个 shard 使用同一个 glob。需要迁移目录时，一并检查别名、CLI 入口、按位置读取的资源、测试及 CI 路径过滤。

## macOS 元数据

根 `.gitignore` 忽略各级 `.DS_Store`，`npm run check:repo` 和 CI 拦截已加入 Git 的副本。Finder 能重新生成这些文件；规则阻止的是 Git 提交与 Git 同步。如果用独立的网盘/文件同步工具，也需要在那个工具里排除 `.DS_Store`。

# LingoLife 源码目录与职责

**先找业务，再找职责。** 业务专用代码放在对应功能里；只有跨业务复用且不反向依赖业务功能的代码，才提到公共层。下表的路径以仓库为根目录。

## Vue 前端：`apps/web/src/`

| 目录 | 查找或放置规则 |
| --- | --- |
| `main.ts`、`App.vue` | 应用启动与根组件 |
| `routes/`、`layouts/` | Vue Router 配置与导航行为；页面骨架与侧栏 |
| `components/` | 跨功能的 Vue 组件，例如加载骨架和评分控件 |
| `composables/` | 跨功能的 Vue 组合式函数，例如录音和语音识别 |
| `api/` | 公共请求基础设施，例如客户端 `client.ts`；业务端点不放这里 |
| `assets/styles/` | 由 Vite 编译的全局样式；已有媒体仍放 `apps/web/public/media/`，保持公开 URL |
| `types/`、`utils/` | 跨功能数据契约与通用工具；纯函数不是 composable |
| `shared/learning/` | 多个学习功能共用的学习规则，例如学习计时 |
| `features/<业务>/<职责>/` | `pages/` 是路由入口，`components/` 是业务 UI，`composables/` 是状态与生命周期逻辑，`api/` 是业务请求，`store/` 是业务共享状态，`model/` 放规则、派生及数据转换 |

```text
features/progress/
├── pages/                 # 学习进度、词汇增长入口
├── components/            # 页面专用组件
├── composables/           # 聚合并维护请求结果
├── api/overview.ts        # 定义进度页需要的各个端点
└── model/                 # 不依赖页面的业务转换
```

例如：`/vocabulary/sprint` 与词汇列表共用 `features/vocabulary/pages/WordsPanel.vue`；速览专用的组件和计时在 `features/breadth/`。内容工作台的入口和组件在 `features/studio/`，仍按素材、阅读、生产、目录、互动细分。

**新增文件**：组件文件名使用 PascalCase；Vue 的 hook 使用 `useXxx.ts`，放在 `composables/`。只有组件内部使用的临时状态留在组件里，无需建 store；没有真实文件就不创建空目录，也不为对齐示例引入 Pinia。共享层不能反向引用 `features/`；别通过公共层转发其他业务。前端 `source-layout.test.mjs` 会检查页面入口、组件与 composable 目录，以及公共层反向依赖。

## NestJS 后端：`apps/api/src/`

- `modules/<业务>/` 放业务 controller、查询和规则，单元测试与被测代码相邻；`infrastructure/` 放 Prisma 等基础设施；`shared/` 放无业务归属的通用工具。
- `main.ts`、`module.ts`、`routes.ts` 维持引导、Nest 装配和兼容路由。物理目录不等于 Nest `@Module`；需要拆控制器或注入边界时，独立验证 HTTP 合约、提供者与数据库行为，不为搬文件重绑依赖。
- npm 命令、路由 URL、API 契约和数据库 schema 保持兼容。移动文件一并更新测试、工具脚本与 CI 路径过滤。

## macOS 元数据

根 `.gitignore` 忽略各级 `.DS_Store`；`npm run check:repo` 和 CI 拦截被强制加入 Git 的副本。Finder 仍能重新生成；若用非 Git 的文件同步工具，需在对应工具里排除。

参考官方指南：[Vue 组合式函数](https://vuejs.org/guide/reusability/composables.html)、[Vue 状态管理](https://vuejs.org/guide/scaling-up/state-management.html)、[Vite 静态资源](https://vite.dev/guide/assets.html)、[Nest 模块](https://docs.nestjs.com/modules)。

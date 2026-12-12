# 本地构建预览与 SPA fallback

LingoLife 目前无身份认证及多用户隔离。只在本机或受保护的 SSH 隧道内访问，勿直接暴露公网。

## 构建产物验收

在 API 和隔离数据库已经启动的情况下：

```sh
npm run build -w @lingolife/web
npm run preview -w @lingolife/web
# 另一个终端：
npm run test:routes:http -w @lingolife/web
```

Vite preview 仅为本地构建验证（127.0.0.1:4173），并非生产服务器。脚本只读检查全部独立路由、故事子路由、旧地址、未知前端路由、构建入口资源、API JSON、原型与三类缺失资源 404。它不会检查 Vue 挂载、客户端重定向结果、交互守卫或真实滚动。缺失资源状态码的合同仅适用于构建预览，不适用于开发服务器。预览不注入开发 CMS token。

## 本机反向代理参考（未部署）

Nginx 示例供日后部署至本地受保护环境时使用，实际 dist 路径需替换。API 和 prototype 不允许回退前端；资产及带文件扩展名的 URL 缺失时返回 404。仅其他前端 URL 回退 index.html，由 Vue Router 渲染前端未找到页面（HTTP 200）。

```nginx
server {
    listen 127.0.0.1:8080;
    server_name localhost;
    root /absolute/path/to/lingolife/apps/web/dist;
    index index.html;

    location = /api { proxy_pass http://127.0.0.1:3000; }
    location ^~ /api/ { proxy_pass http://127.0.0.1:3000; }
    location = /prototype { proxy_pass http://127.0.0.1:3000; }
    location ^~ /prototype/ { proxy_pass http://127.0.0.1:3000; }
    location ^~ /assets/ { try_files $uri =404; }
    location ~ \\.[^/]+$ { try_files $uri =404; }
    location / { try_files $uri $uri/ /index.html; }
}
```

使用 `nginx -t` 检查实际配置，再将烟测指向本机 8080。该示例尚未在真实 Nginx 环境验证，也未配置 HTTPS、登录或公网访问。

## 浏览器交互烟测（可选）

启动已构建的本地预览或 Vite 开发服务器。在 Python 虚拟环境安装 Playwright（独立于项目 npm 依赖）：

```sh
python -m pip install playwright
python -m playwright install chromium
python apps/web/scripts/route-browser-smoke.py
```

也可指定已安装的 Chromium：`LINGOLIFE_CHROMIUM=/usr/bin/chromium`；开发服务器设 `LINGOLIFE_WEB_URL=http://127.0.0.1:5173`。测试在新的临时浏览器上下文运行，使用模拟 API 并阻止写入及外部请求，无需真实个人数据库。覆盖侧栏、标题、404、旧地址、刷新、面包屑、词汇表单保护、移动菜单及筛选前进后退。实际业务数据/真实数据库、复杂剧情、提交并发和滚动定位仍需专项验收。不会自动触发 CI。

## 考试词库来源清单

完整仓库运行时，Web 和 API 读取同一份 `packages/contracts/exam-sources.mjs`。该文件只有固定来源元数据，不含词表、凭据或服务端逻辑。不要只按标题认定来源：标题和完整 SHA 都必须匹配。

- Vite 已将清单打入前端静态资源，浏览器不需要访问仓库目录。
- API 的 CommonJS 编译结果保留相对路径。仅分发后端构建产物时，除正常运行依赖外，需按仓库层级同时保留 `apps/api/dist/` 与 `packages/contracts/exam-sources.mjs`，不能只复制 dist。开发时更新共享文件后重启 API（监听范围为 src）。
- 使用 Node 22.12 或更高版本，保持同步加载 ESM 可用，清单不得加入顶层 await。Node 22.12 默认可能显示实验性提示。现有 compose 只运行 PostgreSQL。

在已安装依赖的构建目录根执行以下只读检查，确认发布包能加载清单：

```sh
node -e "require('node:assert/strict').equal(require('./apps/api/dist/exam-sources.js').examSources.length, 6)"
```

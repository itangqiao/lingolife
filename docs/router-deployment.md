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

Vite preview 仅为本地构建验证（127.0.0.1:4173），并非生产服务器。脚本只读检查全部独立路由、故事子路由、旧地址、未知前端路由、构建入口资源、API JSON、原型与三类缺失资源 404。它不会检查 Vue 挂载、客户端重定向结果、交互守卫或真实滚动。开发服务可用 `LINGOLIFE_WEB_URL=http://127.0.0.1:5173 npm run test:routes:http -w @lingolife/web` 检查同一合同。预览不注入开发 CMS token。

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

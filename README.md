# 浮星坞 · Starport

个人应用目录与随笔站。应用继续部署在各自的域名上，浮星坞负责展示和跳转。支持 Cloudflare Tunnel 已发布的网址、独立域名和 GitHub Pages。

## 管理应用

打开首页右上角的「管理」，或直接访问 `/admin/`，用管理密码登录。

1. 选择「添加应用」，填名称和网址，点击「保存并上架」。省略协议的常见域名会自动补上 HTTPS。简介、图标和分类都可以留空。
2. 可从 16 个内置图标中选择，也可上传 5 MB 以内的 PNG、JPG、WebP 或 SVG。浏览器会将其转为 128 × 128 WebP 缩略图，服务端只保存缩略图。
3. 在「分类管理」中添加、改名、排序或删除分类。编辑应用时也能新建分类。删除分类会把应用移到「未分类」，上架状态不变。
4. 拖动行首手柄或按上下箭头排序。排序作用于整个目录，筛选后请先清空筛选再排序。开关即时上下架，删除需要二次确认。所有修改直接写入服务端，其他访客下次加载即可看到，同一浏览器内已打开的首页会自动刷新。
5. 首页支持分类、网格和列表视图。按 `/` 搜索应用名、简介或域名，按 Esc 清空。

下架会从首页数据中移除应用。已知网址的人仍能直达原站，私人服务请另外配置 Cloudflare Access 或服务端鉴权。只填写可公开的网址，不要填写含密钥的链接、内网管理地址或 Tunnel 令牌。

## 本地运行

使用 Node.js 22.13+（推荐 24）与 npm。在项目根目录执行

```sh
npm ci
cp .env.example .env
```

在 `.env` 中填写独立的随机 `ADMIN_PASSWORD`，然后运行 `npm run dev`。打开 http://localhost:4321/ 。可以用以下命令生成随机密码

```sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

未配置密码或密码不足 12 位时，后台和写入接口保持锁定。不要提交或公开 `.env`。管理会话持续 12 小时，退出或服务重启会使会话失效。连续 1 分钟内登录失败 8 次会暂时限制登录。

## 部署到 Microverse 或 Node 服务器

项目以 Astro 和 Node 运行。首页、后台和写入接口依赖服务端，随笔与关于页面仍在构建时生成。部署时使用站点根路径，运行一个 Node 进程，并为应用提供可写的持久化目录。

| 环境变量 | 用途 |
| --- | --- |
| `SITE_URL` | 主站完整地址，例如 `https://foxerw.com`，构建和运行时均设置。用于 RSS、站点地图、来源检查和 HTTPS Cookie |
| `ADMIN_PASSWORD` | 服务端管理密码。生产环境通过平台的密钥设置注入 |
| `DATA_DIR` | 持久化目录，默认 `./data`。生产建议指向应用发布目录以外的挂载路径，如 `/var/lib/starport` |
| `PORT` | HTTP 端口，默认 4321，Microverse 可自动分配 |
| `HOST` | 监听地址，生产默认 `0.0.0.0`。仅需本地访问时设为 `127.0.0.1` |

```sh
npm ci
npm run build
npm start
```

在 Microverse 中将 Starport 设为根域默认应用，确保根域流量到达 Microverse。若直接运行 Node，让 Tunnel 的主站路由指向此服务的监听地址。其他应用已有的 Tunnel 路由无需修改。生产环境请使用 HTTPS，保留浏览器的 Origin 和 Cookie，确保反向代理不会缓存 `/`、`/admin/` 和 `/api/*`，并允许上传最大 6 MiB 的 JSON 请求。

### 目录迁移与备份

首次运行没有数据文件时，首页读取 `src/data/catalog.ts`。初始目录沿用博客和便签地址，并加入 OnePost、PicMoor 等公开示例，LiveOnlyOnce 默认下架。上线前请核对实际地址，也可以在首次保存前替换初始目录。

后台第一次保存会生成 `DATA_DIR/catalog.json`，其中包含应用、图标、分类、顺序和版本号。发布新版本时务必保留这个目录，避免将它放在 `dist`、`public` 或会被重新创建的容器文件系统内。备份时复制该文件。恢复时停止服务、替换文件再启动。单进程内使用版本检查和原子替换，避免多个窗口相互覆盖。当前适合单实例部署，最多支持 300 个应用、50 个分类，整个目录请求上限 6 MiB。

## 内容与测试

- 关于我位于 `src/content/about.md`，生活随笔位于 `src/content/essays/*.md`。改动这些 Markdown 文件后重新构建。
- `npm run check` 检查类型，`npm test` 运行单元测试。
- 先执行 `npm run build` 与 `npx playwright install chromium`，再执行 `npm run test:e2e`。测试会创建独立临时数据目录并启动本地生产服务器，覆盖登录、应用与分类操作、拖动排序、上传、上下架、退出和重启后的持久化。
- 标题字体提取自 Noto Serif CJK SC，许可见 [SIL Open Font License](public/harbor-title-LICENSE.txt)。

# 浮星坞 · Starport

个人应用目录与随笔站。应用继续部署在各自的域名上，浮星坞负责展示和跳转。支持 Cloudflare Tunnel 已发布的网址、独立域名和 GitHub Pages。

[界面预览](#界面预览) · [Microverse 部署指南](#在-microverse-上部署) · [管理应用](#管理应用) · [本地运行](#本地运行)

## 界面预览

![浮星坞首页，展示应用搜索、分类筛选和应用卡片](docs/screenshots/home.png)

<details>
<summary>查看管理后台</summary>

![管理后台，可拖动排序、编辑应用和切换上架状态](docs/screenshots/admin.png)

</details>

<details>
<summary>查看手机端首页、后台和添加应用表单</summary>

| 首页 | 应用管理 | 添加应用 |
| :---: | :---: | :---: |
| ![手机端应用目录](docs/screenshots/mobile-home.png) | ![手机端排序和上下架操作](docs/screenshots/mobile-admin.png) | ![手机端填写名称和网址、选择图标与分类](docs/screenshots/mobile-editor.png) |

</details>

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

## 在 Microverse 上部署

浮星坞使用 Astro 和 Node.js。首页、后台和写入接口需要常驻的 Node 进程。请使用 **Node.js 应用 (npm)**，从仓库根目录部署完整源码。本文以 `https://foxerw.com` 为例，部署到其他域名时请替换为自己的 HTTPS 地址。

### 1. 创建应用并拉取源码

1. 在 [Microverse](https://github.com/kuoluosaigai/microverse/blob/main/README.zh-CN.md) 主机上用 `node -v` 确认运行平台和 PM2 的账号使用 Node.js 22.13 或更高版本，推荐 Node.js 24。
2. 在仪表板点击「创建应用」，填写下表。已有 `starport` 应用请先备份数据、停止应用，再到「更多 → Git」核对仓库和分支。
3. 进入「更多 → Git → 拉取更新」，等待源码同步到应用目录。确认目录顶层有 `package.json`、`server.mjs` 和 `src/`。如果通过 ZIP 上传，请选用未绑定 Git 的 npm 应用，解压后保持同样的目录结构。

| 设置 | 填写内容 |
| --- | --- |
| 应用名称 | `starport` |
| 部署类型 | Node.js 应用 (npm) |
| Git 仓库地址 | `https://github.com/foXerw/starport.git` |
| 分支 | `main` |
| 自动更新 | 首次部署建议关闭，验证后按需开启 |
| 蓝绿部署 | 关闭。当前文件存储按单进程写入设计 |

### 2. 准备持久化目录

用**运行 Microverse 和 PM2 的账号**在服务器上执行以下命令，创建一个位于应用代码目录之外的独立目录，并打印绝对路径。

```sh
install -d -m 700 "$HOME/.local/share/starport"
realpath "$HOME/.local/share/starport"
```

将输出的完整路径填入下一步的 `DATA_DIR`，例如 `/home/deploy/.local/share/starport`。只填目录路径，无需追加 `catalog.json`。面板不会替你展开 `~` 或 `$HOME`。运行账号需要在目录中创建、写入和重命名文件的权限。使用容器时，先挂载持久卷，再填写进程能访问的容器内绝对路径。

**已有数据时先停服迁移。** 如果以前使用默认路径 `./data/catalog.json`，请先停止应用并备份原文件，再将它复制到新目录，确认目标文件没有被意外覆盖。修改路径不会自动迁移数据。即使平台启用了 `APP_RUNTIME_ROOT`，本版本的浮星坞仍需显式填写 `DATA_DIR`，不会自动读取 `MICROVERSE_DATA_DIR`。

### 3. 设置管理密码与站点地址

先在可信终端生成一个独立随机密码，保存到密码管理器。

```sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('base64url'))"
```

在 **starport 这一行 → 更多 → 环境变量** 中逐项添加并保存。这里的管理密码只用于浮星坞的 `/admin/`，与 Microverse 控制台密码相互独立。

| 变量 | 示例或填写方式 |
| --- | --- |
| `ADMIN_PASSWORD` | 粘贴上一步生成的随机密码，至少 12 位。留空或过短时，后台和写入接口锁定 |
| `DATA_DIR` | 第 2 步打印的绝对路径，例如 `/home/deploy/.local/share/starport` |
| `SITE_URL` | `https://foxerw.com`，与浏览器访问的协议和域名一致，用于来源检查和 HTTPS Cookie |
| `PORT` | 留给 Microverse 自动分配和注入，无需添加 |
| `HOST` | 默认 `0.0.0.0`。反向代理与应用在同一主机且只需本机连接时，可填 `127.0.0.1` |

**构建时也要提供站点地址。** 当前 Microverse 会先执行构建，再把面板变量注入运行进程。请在服务器的浮星坞应用目录中编辑与 `package.json` 同级的 `.env`（默认位置为 Microverse 目录下的 `apps/starport/.env`）。只需写入下面这一行，让 Astro 构建 RSS 和站点地图时使用正确的域名。

```dotenv
SITE_URL=https://foxerw.com
```

如果文件已存在，请保留其他设置。管理密码只放在应用面板。切换域名时同步修改两处地址并重新构建。更换管理密码时更新面板中的 `ADMIN_PASSWORD`，保存后**停止应用再点击启动**，以便重新读取环境变量。原会话随进程退出而失效。

### 4. 启动并接入域名

1. 点击「启动」。Microverse 首次部署会安装依赖（含开发依赖），执行 `npm run build`，再由 PM2 执行 `npm start`。后续启动可跳过未变化的安装和构建步骤。等状态变为「运行中」，可在「更多 → 健康检查」中设置路径 `/` 和响应码 `200`。
2. 如果已启用 Microverse 的 nginx 代理，并把 `foxerw.com` 设为基础域名，在应用行打开「根域名」开关。也可在「域名映射」中将另一个域名指向 `starport`。切换前请确认该域名当前承载的服务。
3. 使用 Cloudflare Tunnel 时，将主站公开主机名指向上述代理并保留原始 Host。若未使用该代理，且 `cloudflared` 与应用在同一主机，可直接指向应用行显示的端口。例如，分配到 `4321` 时填写 `http://127.0.0.1:4321`。其他应用保留各自的路由。
4. 代理应保留 Origin 和 Cookie，允许最大 6 MiB 的 JSON 请求，并对 `/`、`/admin/*`、`/api/*` 绕过缓存。建议仅通过 HTTPS 访问后台。

### 5. 验证部署与备份

- 打开 `https://foxerw.com/admin/`，用浮星坞的管理密码登录。添加一条测试应用并上架，在首页确认能看到它。下架后刷新首页，确认入口消失。
- 第一次保存后检查 `DATA_DIR/catalog.json` 是否生成。停止再启动应用，重新登录，确认刚才的应用仍在后台且保持下架状态。完成后可删除测试条目。
- 查看 `/rss.xml` 和 `/sitemap-0.xml` 中的链接。如果仍显示 `localhost:4321`，检查应用目录的 `.env` 和最新构建日志。如果登录提示来源错误，核对面板中的 `SITE_URL` 和浏览器地址。
- **单独备份外部目录中的 `catalog.json`**，其中包括应用、图标、分类、顺序和版本号。Microverse 的应用 ZIP 不包含该外部目录，导出时却可能包含环境变量和密码，请妥善保管。恢复时先停服，备份当前文件，放回目标版本并核对权限后再启动。

尚无数据文件时，首页读取 [初始目录](src/data/catalog.ts)。博客和便签沿用原地址，OnePost、PicMoor 等使用公开示例，LiveOnlyOnce 默认下架。上线前请逐项核对网址。后台最多支持 300 个应用、50 个分类，整份目录请求上限为 6 MiB。

## 直接在 Node.js 服务器上运行

按上面的说明配置 `SITE_URL`、`ADMIN_PASSWORD` 和 `DATA_DIR`。独立部署时可将它们写入仅运行账号可读的项目根目录 `.env`。在项目根目录执行以下命令，默认监听端口为 `4321`。

```sh
npm ci
npm run build
npm start
```

## 内容与测试

- 关于我位于 `src/content/about.md`，生活随笔位于 `src/content/essays/*.md`。改动这些 Markdown 文件后重新构建。
- `npm run check` 检查类型，`npm test` 运行单元测试。
- 先执行 `npm run build` 与 `npx playwright install chromium`，再执行 `npm run test:e2e`。测试会创建独立临时数据目录并启动本地生产服务器，覆盖登录、应用与分类操作、拖动排序、上传、上下架、退出和重启后的持久化。
- 标题字体提取自 Noto Serif CJK SC，许可见 [SIL Open Font License](public/harbor-title-LICENSE.txt)。

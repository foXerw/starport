# 浮星坞 · Starport

浮星坞是一个带管理后台的个人主页和 Web 工作空间。你可以从首页访问应用、阅读随笔，也可以在工作空间里一边用 OnePost 写文章，一边切到 PicMoor 挑选配图。各应用继续使用自己的域名和部署方式，支持 Cloudflare Tunnel 公开网址和 GitHub Pages。

[下载与使用](#下载与使用) · [界面预览](#界面预览) · [工作空间](#工作空间) · [桌面与应用接入指南](docs/desktop.md) · [Microverse 部署指南](#在-microverse-上部署) · [管理应用](#管理应用) · [本地运行](#本地运行)

## 下载与使用

想先试试在 OnePost 写文章、从 PicMoor 选图插入正文，下载**本地联动演示包**即可。已经部署浮星坞的用户可按自己的域名选择接入方式。

| [v0.2.0 发布页](https://github.com/foXerw/starport/releases/tag/v0.2.0) | 包含内容 |
| --- | --- |
| [下载本地联动演示包](https://github.com/foXerw/starport/releases/download/v0.2.0/Starport-Local-Demo.zip) | 浮星坞、OnePost 和 PicMoor 三个静态站点，含示例图片和本地启动脚本 |
| [下载 OnePost 与 PicMoor 接入版](https://github.com/foXerw/starport/releases/download/v0.2.0/Starport-Connected-Apps.zip) | 两套可独立部署的静态页面，预设浮星坞来源为 `https://foxerw.com` |
| [下载 SHA-256 校验文件](https://github.com/foXerw/starport/releases/download/v0.2.0/SHA256SUMS.txt) | 用于核对上面两个 ZIP 文件的完整性 |

### 本地体验选图和便签联动

1. 安装 [Node.js](https://nodejs.org/) 22.13 或更高版本，解压演示包。在含有 `start.mjs` 的 `Starport-Demo` 目录打开终端，运行 `node start.mjs`。无需安装 npm 依赖或填写 GitHub 凭据。
2. 访问 [本地工作空间](http://127.0.0.1:4370/workspace/)，点击「写作模式」。在 OnePost 正文里放好光标，点「选配图」并选择 PicMoor。
3. 在 PicMoor 打开示例图片详情，点「发送到浮星坞」并选择 OnePost。原稿中会插入 Markdown 图片链接。回到启动台，还可以在便签里写一段文字，点发送图标插入已打开的 OnePost。
4. 在终端按 Ctrl + C 停止演示。脚本仅监听本机的 4370、4371、4372 端口。示例图片使用本机地址，正式发布文章前请换成公网链接。

演示包关闭了管理后台和云端同步。部署完整浮星坞请使用[此版本的项目源码](https://github.com/foXerw/starport/archive/refs/tags/v0.2.0.zip)，参见 [Microverse 部署指南](#在-microverse-上部署)。

### 部署 OnePost 与 PicMoor 接入版

1. **先核对浮星坞的来源。** 预构建包只接受来自 `https://foxerw.com` 的工作空间消息。若协议、域名或端口不同，请按[接入指南](docs/desktop.md#接入-onepost-与-picmoor)用 `scripts/connect-apps.mjs` 和两个应用的原始静态文件重新生成。
2. 把 `onepost/` 和 `picmoor/` 分别部署到与浮星坞来源不同的独立 HTTPS 站点，确保允许浮星坞嵌入。PicMoor 静态版支持示例和 GitHub 模式，图床后端需单独部署。
3. 在浮星坞「管理后台 → 应用管理」中为两项应用填写部署后的网址，选择「工作空间」。展开「嵌入设置」，勾选「切换时保留应用状态」和「允许此来源与工作空间通信」，保存并上架。打开这两个应用即可体验选图回传。

## 界面预览

![浮星坞首页，展示应用搜索、分类筛选和应用卡片](docs/screenshots/home.png)

<details>
<summary>查看工作空间和应用切换</summary>

![启动台，可以搜索应用、筛选分类和从左侧应用栏启动应用](docs/screenshots/workspace.png)

![写作模式，左侧 OnePost 原稿与右侧 PicMoor 图片库分屏](docs/screenshots/workspace-apps.png)

![自由窗口，两个应用可拖动、吸附与缩放](docs/screenshots/windows.png)

</details>

<details>
<summary>查看管理后台</summary>

![管理后台，可拖动排序、编辑应用和切换上架状态](docs/screenshots/admin.png)

</details>

<details>
<summary>查看手机端首页、工作空间和后台</summary>

| 首页 | 工作空间 |
| :---: | :---: |
| ![手机端应用目录](docs/screenshots/mobile-home.png) | ![手机端启动台和底部应用栏](docs/screenshots/mobile-workspace.png) |
| **应用管理** | **添加应用** |
| ![手机端排序和上下架操作](docs/screenshots/mobile-admin.png) | ![手机端填写名称和网址、选择打开方式](docs/screenshots/mobile-editor.png) |

</details>

## 工作空间

点「写作模式」即可在同一屏幕上用 OnePost 写作、用 PicMoor 找图。拖动中线调节宽度，手机会自动切换为上下分屏。在「布局」中还可以选自由窗口、拖动吸附、保存和恢复快照。按 Ctrl + K 或 ⌘ + K 查找应用。

| 功能 | 如何启用 |
| --- | --- |
| 窗口、快照、最近和常用应用 | 进入工作空间即可使用。小屏幕以单窗口或上下分屏展示 |
| 壁纸、主题色、应用栏、日历、待办、便签、天气 | 打开「个性化与同步」。天气需要先设置城市 |
| 跨设备同步、成员可见范围 | 管理员可直接同步。多用户身份可接入 Cloudflare Access |
| 应用互联 | 为可信应用启用通信。选图回传、便签插入等功能需要对应的应用接入版 |
| 服务发现 | 在 Microverse 主机上生成只读报告，管理员在「发现应用」审阅并选择是否收录 |
| 安装到桌面、离线启动台 | 通过 HTTPS 打开工作空间，从浏览器菜单安装 |

[查看具体用法、权限配置、Microverse 导出命令和 OnePost / PicMoor 接入方法](docs/desktop.md)

### 启动与切换

从首页导航进入 `/workspace/`。在启动台按分类浏览，或按 `/` 搜索应用，按回车打开第一项。电脑上的应用栏在左侧，手机上移到底部。带 ↗ 的图标会在浏览器新标签页打开。

1. **打开并切换**。点击 OnePost，输入一段文字。再从应用栏打开 PicMoor，点击顶部的 OnePost 标签就能继续写。点「启动台」或「＋」可以找其他应用，已打开的标签会保留。
2. **管理标签**。重复打开同一个应用会切回原标签。顶部可单独刷新当前应用、全屏或「独立打开」。点 × 关闭标签并释放对应页面。
3. **收藏入口**。例如 `/workspace/?app=onepost` 会直接打开示例目录中的 OnePost。地址栏只接受已上架且设为「工作空间」的应用 ID，应用网址由后台管理。

**切换时保留状态的范围**。每个应用有独立的 iframe，默认切走后只隐藏页面，输入内容、滚动位置等仍留在原页面中。浏览器本地保存标签 ID、布局和个人设置。整页刷新后恢复标签列表和布局，隐藏的标签在第一次选中时才加载。关闭标签、刷新应用或离开工作空间前请先保存草稿。能否恢复未保存的内容取决于应用本身。

### 设置打开方式

进入 `/admin/` →「应用管理」→「编辑」→「打开方式」。保存后，首页、启动台和应用栏都使用这个设置。

| 打开方式 | 适用场景 |
| --- | --- |
| 工作空间 | 允许嵌入的可信应用。展开「嵌入设置」可调整状态保留、附加网址参数和剪贴板权限 |
| 新标签页 | 外部网站、限制嵌入的应用，或需要独立登录的服务 |

- 「固定到工作空间应用栏」默认开启。取消固定后仍可在首页和启动台找到应用。内存占用较高的应用可关闭「切换时保留应用状态」，切回时会重新加载。
- 附加网址参数如 `embed=true&theme=dark` 仅在 iframe 中使用，应用需要自行支持这些参数。「独立打开」始终使用原始网址。参数对访客可见，请勿填写密钥。
- 剪贴板权限默认关闭。仅对可信应用按需开启，请求仍受浏览器授权和安全上下文限制。编辑应用网址后需重新勾选。
- 升级时沿用原来的 `DATA_DIR/catalog.json`，无需迁移。旧条目和后台新建的应用默认在新标签页打开。全新安装的示例中，OnePost、PicMoor、Foxtone 和 Prolly Tree 已设为工作空间模式。

### 嵌入与登录问题

浏览器直接访问各应用，浮星坞不代理站点内容，也不代管登录凭据。启用 HTTPS 的浮星坞应配合 HTTPS 应用使用。如果页面拒绝显示、跳转登录失败或浏览器限制第三方 Cookie，可点顶部「独立打开」，或在后台改为「新标签页」。

对于自己维护的应用，检查**被嵌入应用**的响应头和 Cloudflare 规则。若使用 CSP，请在现有策略的 `frame-ancestors` 中允许浮星坞的实际来源，例如 `frame-ancestors 'self' https://foxerw.com`，并检查 `X-Frame-Options` 是否冲突。仅对需要嵌入的页面开放指定来源。各应用仍需独立做好访问控制。

## 管理应用

打开首页右上角的「管理」，或直接访问 `/admin/`，用管理密码登录。

1. 选择「添加应用」，填名称和网址，点击「保存并上架」。省略协议的常见域名会自动补上 HTTPS。简介、图标和分类都可以留空。
2. 可从 16 个内置图标中选择，也可上传 5 MB 以内的 PNG、JPG、WebP 或 SVG。浏览器会将其转为 128 × 128 WebP 缩略图，服务端只保存缩略图。
3. 在「分类管理」中添加、改名、排序或删除分类。编辑应用时也能新建分类。删除分类会把应用移到「未分类」，上架状态不变。
4. 拖动行首手柄或按上下箭头排序。排序作用于整个目录，筛选后请先清空筛选再排序。开关即时上下架，删除需要二次确认。所有修改直接写入服务端，其他访客下次加载即可看到，同一浏览器内已打开的首页会自动刷新。
5. 首页支持分类、网格和列表视图。按 `/` 搜索应用名、简介或域名，按 Esc 清空。

下架后，应用将从首页、工作空间和公开目录接口中移除。已知网址的人仍能直达原站，私人服务请另外配置 Cloudflare Access 或服务端鉴权。只填写可公开的网址，不要填写含密钥的链接、内网管理地址或 Tunnel 令牌。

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

浮星坞使用 Astro 和 Node.js。首页、工作空间、后台和接口需要常驻的 Node 进程。请使用 **Node.js 应用 (npm)**，从仓库根目录部署完整源码。本文以 `https://foxerw.com` 为例，部署到其他域名时请替换为自己的 HTTPS 地址。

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
4. 代理应保留 Origin 和 Cookie，允许最大 6 MiB 的 JSON 请求，并对 `/`、`/workspace*`、`/admin/*`、`/api/*` 绕过缓存。建议仅通过 HTTPS 访问后台。

### 5. 验证部署与备份

- 打开 `https://foxerw.com/admin/`，用浮星坞的管理密码登录。添加一条测试应用并上架，在首页确认能看到它。下架后刷新首页，确认入口消失。
- 第一次保存后检查 `DATA_DIR/catalog.json` 是否生成。停止再启动应用，重新登录，确认刚才的应用仍在后台且保持下架状态。完成后可删除测试条目。
- 查看 `/rss.xml` 和 `/sitemap-0.xml` 中的链接。如果仍显示 `localhost:4321`，检查应用目录的 `.env` 和最新构建日志。如果登录提示来源错误，核对面板中的 `SITE_URL` 和浏览器地址。
- **单独备份外部目录中的 `catalog.json` 和 `profiles/`**。前者包含应用、权限、图标、分类、顺序和版本号，后者保存已上传的个人设置。Microverse 的应用 ZIP 不包含该外部目录，导出时却可能包含环境变量和密码，请妥善保管。恢复时先停服，备份当前文件，放回目标版本并核对权限后再启动。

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
- 先执行 `npm run build` 与 `npx playwright install chromium`，再执行 `npm run test:e2e`。测试会创建独立临时数据目录并启动本地生产服务器，覆盖登录、应用与分类操作、拖动排序、上传、上下架、退出和重启后的持久化。工作空间测试使用本地模拟的跨域应用，验证切换时的输入和滚动位置、独立刷新、标签恢复、窗口吸附、布局快照、应用通信、成员权限、同步冲突、离线启动和服务发现。
- 标题字体提取自 Noto Serif CJK SC，许可见 [SIL Open Font License](public/harbor-title-LICENSE.txt)。

# 浮星坞桌面使用与接入

## 从写作模式开始

1. 打开 `/workspace/`。示例目录中点「写作模式」，左边打开 OnePost，右边打开 PicMoor。旧目录请先把两个应用的打开方式改成「工作空间」。没有这两个示例 ID 时，先打开一个应用，再点「布局 → 分屏」，选择另一个应用。
2. 拖动分隔线调整比例，双击恢复均分。手机上自动改为上下排列。点击窗口标题栏的交换按钮可调换两边，最大化按钮可切回单窗口。
3. 电脑上点「布局 → 自由窗口」。拖动标题栏移动，拖动四边或四角缩放，靠左右边缘松手吸附到半屏，拖到顶部或双击标题栏最大化。再次双击可还原。最小化后点顶部标签或应用栏图标恢复。
4. 在「布局」中给当前安排命名并保存，启动台会出现同名按钮。最多保存 20 个快照。快照记录未最小化的标签、大小、位置、层叠顺序和分屏比例。切换快照时，其他标签会最小化。已下架、失去访问权限或改为外链的条目会被跳过。
5. 在浮星坞内用 Ctrl + K 或 ⌘ + K 打开快捷搜索，方向键选中后按回车。任意第三方 iframe 获得焦点时，按键由应用接收，此时可点顶部搜索按钮。接入版 OnePost 和 PicMoor 会把这个组合键转给浮星坞。启动台支持切换最近使用和常用排序。

保持状态依赖浏览器保留 iframe。内存不足、关闭标签、刷新、账号退出或管理员修改嵌入地址和权限时，应用可能重新加载。请及时保存原稿。

<details>
<summary>查看手机上下分屏</summary>

<img src="screenshots/mobile-split.png" alt="手机上下分屏" width="360" />

</details>

## 个性化、同步和安装

- 点击顶部滑杆图标，选择壁纸、主题色、应用栏位置和小组件。窄屏固定使用底部应用栏。可上传 JPG、PNG 或 WebP。图片会在浏览器内缩放并压缩为 WebP。
- 桌面包含日历、待办、便签和按需开启的天气。天气默认关闭。保存城市后，浏览器会向 [Open-Meteo](https://open-meteo.com/) 发送城市名并查询对应坐标的天气。留空保存即可关闭。
- 访客设置仅保存在当前浏览器。管理员登录后台后重新打开工作空间，或通过下文的 Cloudflare Access 验证身份，即可在「个性化与同步」上传设置，在另一台设备登录同一身份后拉取。每个身份单独存储。拉取会替换本机设置，旧版本上传会被拒绝。
- **手动同步的内容**包括外观、壁纸、天气城市、便签、待办、最近使用、布局和快照。云端文件位于 `DATA_DIR/profiles/`，需与 `catalog.json` 一并备份。文件与浏览器本地存储中可能有个人内容，勿在共享设备上保存敏感信息。同步不读取其他应用的 Cookie、令牌、草稿或文件。
- 正式构建使用 HTTPS 或 localhost 时，浏览器会注册作用范围为 `/workspace/` 的 Service Worker。支持的浏览器可在设置中点安装，也可从浏览器菜单安装或添加到主屏幕。开机启动由浏览器和操作系统管理。
- 在线访问一次工作空间后，离线仍可打开启动台搜索上次记录的公开入口。离线页不会缓存管理页面、个性化 HTML、受限应用目录和 API 响应。访问在线应用仍需网络。系统通知需手动授权，仅在工作空间运行时发送，未配置后台推送。

## 成员登录与应用可见范围

默认保留管理密码，未配置 Access 时访客可访问公开应用。启用成员身份需要把浮星坞置于 Cloudflare Access 应用保护下，并给进程配置以下变量。

```dotenv
ACCESS_ISSUER=https://your-team.cloudflareaccess.com
ACCESS_AUD=your-access-application-audience
```

1. 在 Cloudflare Zero Trust 为浮星坞设置自托管应用和允许策略。用实际团队域名和此应用的 AUD 替换示例。让 Access 保护工作空间、目录和同步接口，并让反向代理保留 `Cf-Access-Jwt-Assertion`。若首页也需要成员目录，首页请求同样要携带有效的断言。
2. 服务端使用 `jose` 和团队公钥验证 JWT 签名、签发方、受众、有效期和身份信息。无法验证时不授予成员身份。后台写入仍需要独立的管理密码。请限制源站直连，避免绕过 Cloudflare 的入口策略。
3. 后台编辑应用，勾选「仅登录成员可见」。邮箱列表留空时所有已验证成员可见，填写时仅允许指定成员。管理员可以查看全部上架应用。邮箱列表只出现在管理后台。
4. 目录可见范围只控制浮星坞展示的入口。给每个需要保护的子应用单独配置 Access 策略或它本身的鉴权。可以使用同一个身份提供商和 Access 会话。浮星坞不会把登录凭据传给 iframe。应用自身账号、OAuth 和第三方 Cookie 限制仍由各站点处理，必要时先独立打开完成登录。

## Microverse 服务发现

无需向浮星坞提供 Microverse 的管理密码或会话。导出器在 Microverse 主机上以只读模式打开 SQLite 数据库，只生成域名、名称、状态、短提交号、是否可更新和是否更新失败。它读取 `apps`、`proxy_routes` 及可用的 `app_git_source`、`app_update_status` 表。其他数据库结构需先核对版本。

```sh
node /path/to/starport/scripts/microverse-export.mjs \
  /path/to/microverse.db /path/to/private/services.json example.com
```

- 使用 Node.js 22.13+，建议 24。数据库路径应来自当前 Microverse 配置。最后一个参数为可选基础域名，只有配置了对应的泛域名路由时才填写。省略时仅导出明确绑定到应用的自定义域名。通过 Tunnel 单独设置、未写入 Microverse 的域名仍需手动添加。
- 将命令放入主机计划任务，例如每分钟执行一次。输出文件应在网站公开目录之外。默认文件权限为 600，建议让导出器和浮星坞使用相同的运行账号，或为报告单独设置只读挂载。不要把原始数据库放进浮星坞。
- 在浮星坞设置 `MICROVERSE_REPORT=/path/to/private/services.json` 并重启。管理员打开「发现应用」即可查看报告，选择「收录」后检查名称和 HTTPS 地址。新发现的应用默认下架且限成员可见，保存时可自行调整。
- 管理员的工作空间每分钟读取报告，可查看服务概况和更新提醒。超过十分钟的报告在后台标为可能过期。运行状态来自 Microverse 上次记录，公网可用性请另外监测。

## 应用互联

后台对每个可信应用开启「工作空间 → 嵌入设置 → 允许此来源与工作空间通信」。默认关闭。不同应用建议使用独立 HTTPS 来源，避免在同一来源托管不可信页面。应用更换网址后需重新确认权限。通信需要子应用配合，普通网页仍可分屏和切换。

### 接入 OnePost 与 PicMoor

以下命令使用两个项目已有的静态文件，生成两个新的部署目录。替换浮星坞的真实来源，包含协议和非默认端口，末尾无斜杠。输出目录必须尚不存在。

```sh
node scripts/connect-apps.mjs https://foxerw.com \
  ../onepost/OnePost.html ../picmoor/server/internal/api/web/admin \
  ../connected-apps
```

1. 分别部署输出的 `onepost/` 和 `picmoor/` 静态站点。在后台填写实际部署网址，启用通信和状态保留。静态 PicMoor 支持示例和 GitHub 模式，保留原图床服务的访问控制。自托管 Go 管理端默认禁止嵌入，建议独立打开。本工具不会改动服务端安全策略。
2. 在 OnePost 把光标放在正文位置，点「选配图」，选 PicMoor。打开图片详情，点击「发送到浮星坞」，确认目标为 OnePost 后就会插入 Markdown 图片。只支持 HTTP(S) 链接，当前会话的 blob 图片需先上传。
3. 从启动台的便签点发送图标，选择已打开的接入版 OnePost，可以插入便签正文。接入版只处理纯文本、链接和图片。更新应用版本后重新生成并测试接入包。

![确认把选中的图片发送给 OnePost](screenshots/transfer.png)

### 其他应用的消息协议

消息使用 `postMessage`，固定 `channel: 'starport/v1'`。浮星坞检查消息来源与具体 iframe 的窗口对象。应用同样需要检查父窗口和精确来源。以下示例放在子应用脚本中，替换为实际域名。不要将用户输入当作 HTML、代码或任意指令执行。

```js
const workspace = 'https://foxerw.com'
const channel = 'starport/v1'
function send(type, fields = {}) {
  window.parent.postMessage({ channel, type, ...fields }, workspace)
}
window.addEventListener('message', (event) => {
  if (window.parent === window || event.source !== window.parent) return
  if (event.origin !== workspace || event.data?.channel !== channel) return
  const { type, payload, accent } = event.data
  if (type === 'hello') send('ready')
  if (type === 'theme' && /^#[0-9a-f]{6}$/i.test(accent)) {
    document.documentElement.style.setProperty('--starport-accent', accent)
  }
  if (type === 'receive' && payload?.kind === 'text') {
    document.querySelector('#inbox').textContent = payload.text
  }
})
```

| 从子应用发送 | 作用 |
| --- | --- |
| `send('share', {payload: {kind: 'text', text: '一段文字'}})` | 选择已握手的接收方，发送纯文本，最多 65,536 字符 |
| `send('share', {payload: {kind: 'image', name, url}})` | 发送图片名称和 HTTP(S) 链接 |
| `send('share', {payload: {kind: 'link', url}})` | 发送 HTTP(S) 链接 |
| `send('share', {payload: {kind: 'file', file}})` | 传递至多 5 MiB 的浏览器 File 对象，接收方须自行验证 |
| `send('share', {payload: {kind: 'command', action: 'open-draft'}})` | 发送动作名。接收应用须维护自己的动作白名单 |
| `send('pick-image')` | 让用户选择图床应用 |
| `send('suggest-theme', {accent: '#8ce0cc'})` | 提议主题色，用户确认后应用到桌面 |
| `send('notify', {text: '上传完成'})` | 向通知中心发送一条消息，最多 180 字符 |
| `send('palette')` | 请求打开快捷搜索 |

同一个应用的操作消息间隔至少 500 毫秒。除握手外只受理可见应用的请求。分享内容只交给用户选择的接收方，消息不会自动上传或持久化。

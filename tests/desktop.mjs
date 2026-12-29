import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
const dir = mkdtempSync('node_modules/.test-starport-desktop-');
const file = resolve(dir, 'catalog.json');
const report = resolve(dir, 'report.json');
const dbPath = resolve(dir, 'microverse.db');
const probe = createServer().listen(0, '127.0.0.1');
await once(probe, 'listening');
const port = probe.address().port;
await new Promise((r) => probe.close(r));
const base = 'http://127.0.0.1:' + port;
const password = randomUUID();
const api = (path) => base + '/api/' + path;
const headers = { 'X-Starport': '1', 'Content-Type': 'application/json', Origin: base };
let server, browser;
try {
  const db = new DatabaseSync(dbPath);
  db.exec(`CREATE TABLE apps(id INTEGER,name TEXT,status TEXT,is_default INTEGER);
 INSERT INTO apps VALUES(1,'test-app','running',0);
 CREATE TABLE proxy_routes(host TEXT,target_app_id INTEGER,target_type TEXT);
 INSERT INTO proxy_routes VALUES('tools.example.com',1,'app');
 CREATE TABLE app_git_source(app_id INTEGER,deployed_commit TEXT, remote_commit TEXT,last_status TEXT,webhook_secret TEXT);
 INSERT INTO app_git_source VALUES(1,'abcdef12345','abcdef99999','ok','never-export');
 CREATE TABLE app_env(name TEXT,value TEXT);
 INSERT INTO app_env VALUES('PASSWORD','never-export');`);
  db.close();
  execFileSync(process.execPath, ['scripts/microverse-export.mjs', dbPath, report]);
  assert(!readFileSync(report, 'utf8').includes('never-export'));
  server = spawn(process.execPath, ['server.mjs'], {
    env: {
      ...process.env,
      SITE_URL: base,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATA_DIR: dir,
      ADMIN_PASSWORD: password,
      MICROVERSE_REPORT: report,
    },
  });
  await once(server.stdout, 'data');
  const { apps, categories } = await (await fetch(api('apps'))).json();
  for (const app of apps) {
    app.url = 'https://' + app.id + '.example/';
    app.bridge = ['onepost', 'picmoor'].includes(app.id);
  }
  apps.push({
    ...apps[0],
    name: '内部应用',
    id: 'internal',
    url: 'https://internal.example/',
    private: true,
    members: ['hidden@example.com'],
  });
  writeFileSync(file, JSON.stringify({ apps, categories, revision: 1 }));
  for (const path of ['/', '/api/apps', '/workspace/']) {
    const text = await (
      await fetch(base + path, {
        headers: { 'Cf-Access-Authenticated-User-Email': 'hidden@example.com' },
      })
    ).text();
    assert(!text.includes('internal.example') && !text.includes('hidden@example.com'));
  }
  for (const path of ['microverse', 'profile']) assert.equal((await fetch(api(path))).status, 401);
  const login = await fetch(api('session'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ password }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const auth = { ...headers, cookie, 'X-Starport-Profile': 'owner' };
  const privateApps = await (await fetch(api('apps'), { headers: auth })).text();
  assert(privateApps.includes('internal.example') && !privateApps.includes('hidden@example.com'));
  const service = (await (await fetch(api('microverse'), { headers: auth })).json()).services[0];
  assert.deepEqual(service, {
    name: 'test-app',
    host: 'tools.example.com',
    status: 'running',
    version: 'abcdef12',
    update: true,
    failed: false,
  });
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chromium' });
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  await ctx.addCookies([{ name: 'starport_session', value: cookie.split('=')[1], url: base }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await ctx.route('https://*.example/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: `<textarea></textarea><script>
 onmessage=e=>{if(e.data.type==='hello')parent.postMessage({channel:'starport/v1',type:'ready'},e.origin);
 if(e.data.type==='receive')document.querySelector('textarea').value=e.data.payload.text};
 </script>`,
    }),
  );
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const frame = (id) => page.frameLocator('.pane[data-id="' + id + '"] iframe').locator('textarea');
  const move = async (node, x, y) => {
    const rect = await node.boundingBox();
    await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 12 });
    await page.mouse.up();
  };
  await page.goto(base + '/workspace/');
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await page.fill('[name=task]', '写作清单');
  await click('新增待办');
  await click('写作模式');
  await frame('onepost').fill('temporary draft');
  await frame('picmoor').waitFor();
  await move(page.locator('.divider'), 780, 330);
  assert((await page.locator('.divider').getAttribute('aria-valuenow')) > 50);
  await click('窗口布局');
  await page.fill('[aria-label=快照名称]', '写作快照');
  await click('保存快照');
  await click('自由窗口');
  await click('PicMoor');
  const pane = page.locator('.pane[data-id=picmoor]');
  await move(pane.locator('.pane-title'), 1277, 180);
  assert(Math.abs((await pane.boundingBox()).width - (1280 - 82) / 2) < 3);
  await move(pane.locator('.handle.w'), 520, 350);
  assert((await pane.boundingBox()).width > 700);
  await click('最大化PicMoor');
  await click('还原PicMoor');
  await click('最小化PicMoor');
  assert(!(await pane.isVisible()));
  await click('PicMoor');
  await click('启动台');
  await click('写作快照');
  assert.equal(await frame('onepost').inputValue(), 'temporary draft');
  assert.equal(await page.locator('.tile:visible').count(), 2);
  await page.keyboard.press('Control+k');
  await page.fill('input[type=search]', 'Foxtone');
  await page.keyboard.press('Enter');
  await frame('foxtone').waitFor();
  const send = (id, packet) =>
    frame(id).evaluate(
      (_el, { base, packet }) => parent.postMessage({ channel: 'starport/v1', ...packet }, base),
      { base, packet },
    );
  const share = { type: 'share', payload: { kind: 'text', text: '跨应用内容' } };
  await send('foxtone', share);
  await page.waitForTimeout(180);
  assert.equal(await page.locator('dialog').count(), 0);
  await click('PicMoor');
  await send('picmoor', share);
  await page
    .locator('dialog')
    .getByRole('button', { name: /OnePost/ })
    .click();
  await page.waitForFunction(() => !document.querySelector('dialog'));
  assert.equal(await frame('onepost').inputValue(), '跨应用内容');
  console.log(
    'Split, drag, resize, snap, minimize, snapshots, keyboard search and trusted sharing passed',
  );
  await click('启动台');
  await page.fill('[aria-label=桌面便签]', '便签正文');
  await click('发送便签');
  await page
    .locator('dialog')
    .getByRole('button', { name: /OnePost/ })
    .click();
  await page.waitForFunction(() => !document.querySelector('dialog'));
  assert.equal(await frame('onepost').inputValue(), '便签正文');
  await click('个性化与同步');
  await click('极光');
  await click('右侧');
  await click('上传设置');
  await page.getByText(/已上传/).waitFor();
  const get = () => fetch(api('profile'), { headers: auth }).then((r) => r.json());
  const profile = await get();
  assert.equal(profile.prefs.todos[0].text, '写作清单');
  assert.equal(profile.prefs.background, 'aurora');
  assert.equal(
    (await fetch(api('profile'), { headers: { ...auth, 'X-Starport-Profile': 'not-me' } })).status,
    401,
  );
  assert.equal(
    (
      await fetch(api('profile'), {
        method: 'PUT',
        headers: auth,
        body: JSON.stringify({ ...profile, revision: 0 }),
      })
    ).status,
    409,
  );
  await click('星港');
  await click('拉取设置');
  await page.getByText(/已拉取/).waitFor();
  assert.equal(await page.locator('.desk').getAttribute('data-bg'), 'aurora');
  await click('关闭面板');
  await page.setViewportSize({ width: 375, height: 820 });
  assert.equal(await page.locator('.divider').getAttribute('aria-orientation'), 'horizontal');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByText('浮星坞 · 离线启动台', { exact: true }).waitFor();
  assert(!(await page.locator('body').innerText()).includes('内部应用'));
  assert((await page.locator('nav a').count()) > 0);
  await ctx.setOffline(false);
  await page.setViewportSize({ width: 1240, height: 850 });
  await page.goto(base + '/admin/');
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await click('发现应用');
  await click('收录');
  assert.equal(await page.inputValue('input[name=url]'), 'https://tools.example.com');
  assert(await page.getByRole('checkbox', { name: '仅登录成员可见' }).isChecked());
  assert.equal(
    await page.getByRole('switch', { name: '上架到首页和工作空间' }).getAttribute('aria-checked'),
    'false',
  );
  await click('保存应用');
  await page.getByText('已收录', { exact: true }).waitFor();
  assert(!(await (await fetch(api('apps'))).text()).includes('tools.example.com'));
  assert.deepEqual(errors, []);
  console.log(
    'Profile sync, private catalog, stale writes, Microverse discovery, and offline launcher passed',
  );
} finally {
  await browser?.close();
  server?.kill();
  rmSync(dir, { recursive: true, force: true });
}

// Runs against the production build with a fresh, isolated data directory.
import { verifyWorkspace } from './workspace.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

const portCheck = createServer().listen(0, '127.0.0.1');
await once(portCheck, 'listening');
const port = portCheck.address().port;
await new Promise((resolve) => portCheck.close(resolve));
const base = 'http://127.0.0.1:' + port;
const dir = mkdtempSync('node_modules/.test-starport-');
const read = () => JSON.parse(readFileSync(dir + '/catalog.json', 'utf8'));
const password = randomUUID();
const headers = { 'Content-Type': 'application/json', 'X-Starport': '1', Origin: base };
let server, browser;
async function start(adminPassword = password) {
  server = spawn(process.execPath, ['server.mjs'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      SITE_URL: base,
      DATA_DIR: dir,
      ADMIN_PASSWORD: adminPassword,
    },
  });
  for (let attempt = 0; attempt < 60; attempt++) {
    if ((await fetch(base).catch(() => null))?.ok) return;
    await delay(100);
  }
  throw Error('Production server not ready');
}
async function stop() {
  if (server?.exitCode === null && !server.killed) {
    server.kill();
    await once(server, 'exit');
  }
}
try {
  await start('');
  const signIn = () =>
    fetch(base + '/api/session', { method: 'POST', headers, body: JSON.stringify({ password }) });
  assert.equal((await signIn()).status, 503);
  await stop();
  await start();
  const home = () => fetch(base).then((r) => r.text());
  assert(!(await home()).includes('liveonlyonce.me'));
  const privateResponse = await fetch(base + '/admin/');
  assert.match(privateResponse.headers.get('cache-control'), /no-store/);
  assert(!(await privateResponse.text()).includes('liveonlyonce.me'));
  for (const path of ['/about/', '/essays/', '/rss.xml', '/essays/hello-fuxingwu/']) {
    assert.equal((await fetch(base + path)).status, 200, path);
  }
  const put = (data, extra = {}) =>
    fetch(base + '/api/catalog', {
      method: 'PUT',
      headers: { ...headers, ...extra },
      body: JSON.stringify(data),
    });
  assert.equal((await put({})).status, 401);
  assert.equal((await put({}, { Origin: 'https://example.com' })).status, 403);
  console.log('Locked admin, private state and public routes verified');
  browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chromium' });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const errors = [];
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => errors.push(e.message));
  const click = (name) => p.getByRole('button', { name, exact: true }).click();
  const waitSave = async (action) => {
    const [res] = await Promise.all([
      p.waitForResponse((r) => r.url() === base + '/api/catalog'),
      action(),
    ]);
    assert.equal(res.status(), 200, await res.text().then((s) => s.slice(0, 150)));
    await p.waitForSelector('dialog', { state: 'detached' });
    await p.waitForFunction(() => !document.querySelector('.panel-title button')?.disabled);
  };
  await p.goto(base + '/admin/');
  await p.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await p.locator('input[name=password]').fill('invalid');
  await click('登录');
  await p.getByText('管理密码不正确').waitFor();
  await p.locator('input[name=password]').fill(password);
  await click('登录');
  await p.locator('.management-panel').waitFor();
  await p.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  const cookie = (await context.cookies()).find((c) => c.name === 'starport_session');
  assert(cookie.httpOnly && cookie.sameSite === 'Strict');
  const auth = { cookie: cookie.name + '=' + cookie.value };
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await click('添加应用');
  await p.fill('input[name=name]', '浮星测试');
  await p.fill('input[name=url]', 'sample.example.com/app');
  await waitSave(() => click('保存并上架'));
  const item = page.locator('a.app-card').filter({ hasText: '浮星测试' });
  await item.waitFor();
  assert.equal(await item.getAttribute('href'), 'https://sample.example.com/app');
  const original = read();
  assert.equal(
    (await put({ ...original, apps: [{ ...original.apps[0], url: 'javascript:alert(1)' }] }, auth))
      .status,
    400,
  );
  await click('编辑浮星测试');
  await click('选择图标');
  await click('相机');
  await p.selectOption('dialog select', '+');
  await p.fill('input[name=categoryName]', '星际探索');
  await waitSave(() => click('保存修改'));
  assert.equal(read().apps.at(-1).icon, 'camera');
  assert.equal((await put(original, auth)).status, 409);
  console.log(
    'Login, create with name and URL, built-in icon, stale writes and cross-tab sync verified',
  );
  await click('编辑浮星测试');
  await p.setInputFiles('dialog input[type=file]', 'public/favicon.svg');
  await p.locator('dialog img.custom').waitFor();
  await waitSave(() => click('保存修改'));
  assert.match(read().apps.at(-1).icon, /^data:image\/webp;base64,/);
  await waitSave(() => click('上移浮星测试'));
  assert.equal(read().apps.at(-2).name, '浮星测试');
  const rows = p.locator('.entry');
  const before = read().apps.map((a) => a.id);
  await p.bringToFront();
  await p.evaluate(() => window.scrollTo(0, 0));
  await waitSave(async () => {
    const from = await rows.first().locator('.grip').boundingBox();
    const to = await rows.nth(1).boundingBox();
    await p.mouse.move(from.x + 10, from.y + 12);
    await p.mouse.down();
    await p.mouse.move(from.x + 10, to.y + to.height - 8, { steps: 7 });
    await delay(300);
    await p.mouse.up();
  });
  assert.equal(read().apps[0].id, before[1]);
  await click('分类管理');
  await waitSave(() => click('上移星际探索'));
  assert.equal(read().categories.at(-2).name, '星际探索');
  await click('编辑星际探索');
  await p.fill('input[name=name]', '航海');
  await waitSave(() => click('保存'));
  await page.getByRole('button', { name: '航海' }).click();
  assert.equal(await page.locator('.app-card').count(), 1);
  await page.getByRole('button', { name: '列表视图' }).click();
  await page.locator('.compact img.custom').waitFor();
  await page.keyboard.press('/');
  await page.keyboard.type('unmatched');
  await page.getByText('没有找到匹配的应用').waitFor();
  await page.keyboard.press('Escape');
  await item.waitFor();
  await click('删除航海');
  await waitSave(() => click('确认删除'));
  assert.equal(read().apps.at(-2).category, null);
  await click('应用管理');
  await p.setViewportSize({ width: 375, height: 812 });
  await waitSave(() => p.getByRole('switch', { name: '下架浮星测试' }).click());
  assert(!(await home()).includes('sample.example.com'));
  await item.waitFor({ state: 'detached' });
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  await waitSave(() => p.getByRole('switch', { name: '上架浮星测试' }).click());
  assert((await home()).includes('sample.example.com'));
  await item.waitFor();
  await page.waitForSelector('astro-island:not([ssr])', { state: 'attached' });
  console.log('Upload, drag, category edits, search, list mode and mobile publish/unpublish verified');
  for (const width of [320, 390, 768, 1000, 1440]) {
    for (const tab of [page, p]) {
      await tab.setViewportSize({ width, height: 830 });
      assert(
        await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'overflow ' + tab.url() + ' ' + width,
      );
    }
  }
  await click('删除浮星测试');
  await waitSave(() => click('确认删除'));
  assert(!read().apps.some((a) => a.name === '浮星测试'));
  await item.waitFor({ state: 'detached' });
  await verifyWorkspace({ base, context, page, p, click, waitSave, read });
  await click('退出登录');
  await p.locator('input[name=password]').waitFor();
  assert.equal((await put(read(), auth)).status, 401);
  assert.deepEqual(errors, []);
  await stop();
  await start();
  assert((await home()).indexOf('PicMoor') < (await home()).indexOf('OnePost'));
  console.log('Responsive widths, delete, logout and restart persistence verified');
} finally {
  await browser?.close();
  await stop();
  rmSync(dir, { recursive: true, force: true });
}

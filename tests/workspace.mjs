import assert from 'node:assert/strict';

// Intercept only the test apps so the browser loads real cross-origin frames without external services.
export async function verifyWorkspace({ base, context, page, p, click, waitSave, read }) {
  const loads = { '/edit': 0, '/album': 0 };
  await context.route('https://*.example/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path in loads) loads[path]++;
    return route.fulfill({
      contentType: 'text/html',
      body: '<textarea></textarea><div style="height:3000px"></div>',
    });
  });
  for (const path of ['/workspace/', '/api/apps']) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
    assert(!(await res.text()).includes('liveonlyonce.me'));
  }
  const button = (name) => page.getByRole('button', { name, exact: true });
  const pinned = (name) => page.locator('.desk-dock').getByRole('link', { name, exact: true });
  const fields = (name) => page.frameLocator('iframe[title="' + name + '"]').locator('textarea');
  const workspace = p.getByRole('radio', { name: '工作空间', exact: true });
  const editUrl = 'https://editor.example/edit?lang=zh#draft';
  await page.goto(base + '/workspace/?app=https%3A%2F%2Fother.example');
  await page.getByText(/这个应用已下架/).waitFor();
  assert.equal(await page.locator('iframe').count(), 0);
  await page.goto(base);
  for (const [name, url] of [
    ['测试编辑器', editUrl],
    ['测试相册', 'https://album.example/album'],
    ['测试外链', 'https://misc.example/site'],
  ]) {
    await click('添加应用');
    await p.fill('dialog input[name=name]', name);
    await p.fill('dialog input[name=url]', url);
    assert(await p.getByRole('radio', { name: '新标签页' }).isChecked());
    if (name !== '测试外链') await workspace.check();
    if (name === '测试编辑器') {
      await p.locator('dialog summary').click();
      await p.fill('[name=embedParams]', 'compact=1');
      await p.uncheck('[name=pinned]');
      assert(await p.isChecked('[name=keepAlive]'));
      assert(!(await p.isChecked('[name=allowClipboard]')));
    }
    await waitSave(() => click('保存并上架'));
    await page.locator('a.app-card').filter({ hasText: name }).waitFor();
  }
  const editorId = read().apps.find((a) => a.name === '测试编辑器').id;
  const editorLink = page.locator('a.app-card').filter({ hasText: '测试编辑器' });
  assert.equal(await editorLink.getAttribute('href'), '/workspace/?app=' + editorId);
  await editorLink.click();
  const editor = fields('测试编辑器'),
    album = fields('测试相册');
  await editor.fill('尚未保存的正文');
  await editor.evaluate(() => window.scrollTo(0, 450));
  assert.equal(await pinned('测试编辑器').count(), 0);
  const frame = page.locator('iframe[title="测试编辑器"]');
  assert.equal(await frame.getAttribute('src'), 'https://editor.example/edit?lang=zh&compact=1#draft');
  assert.match(await frame.getAttribute('allow'), /clipboard-read 'none'/);
  assert.equal(await page.locator('a.independent').getAttribute('href'), editUrl);
  await pinned('测试相册').click();
  await album.fill('临时筛选');
  await button('启动台').click();
  await page.locator('.desk-search input').fill('测试编辑');
  assert.equal(await page.locator('.desk-grid a').count(), 1);
  await page.locator('.desk-search input').press('Enter');
  await frame.waitFor();
  assert.equal(await editor.inputValue(), '尚未保存的正文');
  assert.equal(await editor.evaluate(() => window.scrollY), 450);
  assert.deepEqual(loads, { '/edit': 1, '/album': 1 });
  assert.equal(await page.locator('.desk-tab').count(), 2);
  const [popup] = await Promise.all([context.waitForEvent('page'), pinned('测试外链').click()]);
  await popup.waitForURL('https://misc.example/site');
  await popup.close();
  await button('测试相册').click();
  assert.equal(await album.inputValue(), '临时筛选');
  await button('刷新当前应用').click();
  await page.waitForSelector('iframe[title="测试相册"]');
  await album.waitFor();
  assert.equal(await album.inputValue(), '');
  assert.equal(await editor.inputValue(), '尚未保存的正文');
  assert.deepEqual(loads, { '/edit': 1, '/album': 2 });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 810 });
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.desk-bar').scrollWidth <= innerWidth,
      ),
    );
  }
  await button('全屏').click();
  await button('退出全屏').click();
  await button('测试编辑器').click();
  await page.waitForURL(base + '/workspace/?app=' + editorId);
  await page.reload();
  await editor.waitFor();
  assert.equal(await page.locator('.desk-tab').count(), 2);
  assert.equal(await page.locator('iframe').count(), 1);
  assert.deepEqual(loads, { '/edit': 2, '/album': 2 });
  await editor.fill('第二次测试');
  await button('测试相册').click();
  await album.waitFor();
  await button('关闭测试相册').click();
  await frame.waitFor();
  assert.equal(await editor.inputValue(), '第二次测试');
  console.log(
    'Workspace links, cross-origin draft and scroll, external tab, single refresh, fullscreen, mobile and lazy restore verified',
  );

  await click('编辑测试编辑器');
  assert(await workspace.isChecked());
  await p.check('[name=pinned]');
  await waitSave(() => click('保存修改'));
  await pinned('测试编辑器').waitFor();
  assert.equal(await editor.inputValue(), '第二次测试');
  await click('编辑测试编辑器');
  await p.uncheck('[name=pinned]');
  await p.fill('dialog input[name=name]', '测试写作');
  await waitSave(() => click('保存修改'));
  await button('测试写作').waitFor();
  assert.equal(await pinned('测试写作').count(), 0);
  assert.equal(await fields('测试写作').inputValue(), '第二次测试');
  assert.equal(loads['/edit'], 2);
  await click('编辑测试相册');
  await p.locator('dialog summary').click();
  await p.uncheck('[name=keepAlive]');
  await p.check('[name=allowClipboard]');
  await waitSave(() => click('保存修改'));
  await pinned('测试相册').click();
  await album.waitFor();
  assert.match(
    await page.locator('iframe[title="测试相册"]').getAttribute('allow'),
    /clipboard-read 'src'/,
  );
  await button('测试写作').click();
  await page.locator('iframe[title="测试相册"]').waitFor({ state: 'detached' });
  await click('编辑测试写作');
  await p.getByRole('radio', { name: '新标签页' }).check();
  await waitSave(() => click('保存修改'));
  await page.locator('iframe[title="测试写作"]').waitFor({ state: 'detached' });
  assert.equal(
    await page.locator('.desk-grid a').filter({ hasText: '测试写作' }).getAttribute('target'),
    '_blank',
  );
  await waitSave(() => p.getByRole('switch', { name: '下架测试相册' }).click());
  await pinned('测试相册').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.desk-tab').count(), 0);
  await click('添加应用');
  await p.fill('dialog input[name=name]', '递归地址');
  await p.fill('dialog input[name=url]', base + '/workspace/');
  await workspace.check();
  await waitSave(() => click('保存并上架'));
  await pinned('递归地址').click();
  await page.locator('.frame-fallback').waitFor();
  assert.equal(await page.locator('iframe').count(), 0);
  assert.equal(await page.locator('a.independent').getAttribute('target'), '_blank');
  console.log(
    'Live catalog sync, pinning, clipboard opt-in, disposal, switching launch mode and unpublishing verified',
  );
}

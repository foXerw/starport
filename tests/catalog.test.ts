import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { expect, test } from 'vitest';
import { catalogSchema, publishedCatalog } from '../src/lib/catalog';
import { initialCatalog } from '../src/data/catalog';
import { catalogStore } from '../src/server/store';
import { localWrite, readJson } from '../src/server/auth';

test('hide unpublished apps and unused categories without changing the saved order', () => {
  const catalog = structuredClone(initialCatalog);
  catalog.apps[0].published = false;
  catalog.categories.push({ id: 'unused', name: '未公开' });
  const result = publishedCatalog(catalog);
  expect(result.apps).toEqual(catalog.apps.filter((a) => a.published));
  expect(result.categories.some((c) => c.id === 'unused')).toBe(false);
  expect(catalog.apps[0].name).toBe('OnePost');
});

test('reject unsafe links, active image types, dangling references and duplicate categories', () => {
  for (const url of [
    'javascript:void(0)',
    'data:text/html,test',
    '//site.example',
    'https://me:password@a.com',
    'http://a b',
  ]) {
    const bad = structuredClone(initialCatalog);
    bad.apps[0].url = url;
    expect(catalogSchema.safeParse(bad).success).toBe(false);
  }
  for (const patch of [
    { icon: 'data:image/svg+xml;base64,dGVzdA==' },
    { category: 'missing' },
    { name: ' ' },
  ]) {
    expect(
      catalogSchema.safeParse({ ...initialCatalog, apps: [{ ...initialCatalog.apps[0], ...patch }] })
        .success,
    ).toBe(false);
  }
  expect(
    catalogSchema.safeParse({
      ...initialCatalog,
      categories: [...initialCatalog.categories, { id: 'other', name: '生活记录' }],
    }).success,
  ).toBe(false);
});

test('a new store can reopen the catalog and a stale window cannot overwrite it', () => {
  const dir = mkdtempSync('node_modules/.test-starport-');
  try {
    const store = catalogStore(dir);
    const snapshot = store.read();
    const saved = store.save({ ...snapshot, apps: [] });
    expect(saved?.revision).toBe(1);
    expect(store.save(snapshot)).toBeNull();
    expect(catalogStore(dir).read()).toEqual(saved);
    expect(JSON.parse(readFileSync(dir + '/catalog.json', 'utf8')).apps).toEqual([]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('writes must come from this origin with a custom header and a bounded JSON body', async () => {
  const url = new URL('https://starport.example/');
  const request = (origin: string, key = '1') =>
    new Request(url, {
      method: 'POST',
      body: '{"key":"value"}',
      headers: { origin, 'Content-Type': 'application/json', 'x-starport': key },
    });
  expect(localWrite({ request: request(url.origin), url })).toBe(true);
  expect(localWrite({ request: request(url.origin, ''), url })).toBe(false);
  expect(localWrite({ request: request('https://different.example'), url })).toBe(false);
  expect(await readJson(request(url.origin), 4)).toBeNull();
  expect(await readJson(request(url.origin), 100)).toEqual({ key: 'value' });
});

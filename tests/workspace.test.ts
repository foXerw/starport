import { expect, test } from 'vitest';
import { catalogSchema, type App } from '../src/lib/catalog';
import { closeTab, frameUrl, launchHref, openTab, restoreTabs } from '../src/lib/workspace';

const legacy: App = {
  id: 'legacy',
  name: '旧应用',
  url: 'https://app.example/path?theme=light&lang=zh#editor',
  published: true,
  description: '',
  category: null,
  icon: 'orbit',
};
const editor: App = { ...legacy, id: 'editor', openMode: 'workspace' };

test('old catalogs open externally and new options are validated', () => {
  const catalog = { revision: 2, apps: [legacy], categories: [] };
  expect(catalogSchema.parse(catalog)).toEqual(catalog);
  expect(launchHref(legacy)).toMatchObject({
    href: legacy.url,
    target: '_blank',
    rel: 'noopener noreferrer',
  });
  expect(launchHref(editor).href).toBe('/workspace/?app=editor');
  for (const patch of [
    { openMode: 'custom' },
    { keepAlive: 'yes' },
    { allowClipboard: 1 },
    { pinned: 0 },
    { embedParams: 'a'.repeat(513) },
  ]) {
    expect(catalogSchema.safeParse({ ...catalog, apps: [{ ...editor, ...patch }] }).success).toBe(false);
  }
});

test('embedded parameters preserve untouched fields, fragments and the original standalone destination', () => {
  expect(frameUrl(editor)).toBe(editor.url);
  const app = { ...editor, embedParams: '?theme=dark&tag=1&tag=2&embed=true' };
  expect(frameUrl(app)).toBe(
    'https://app.example/path?lang=zh&theme=dark&tag=1&tag=2&embed=true#editor',
  );
  expect(app.url).toBe(legacy.url);
  expect(new URL(frameUrl({ ...editor, embedParams: 'https://other.example/' })).origin).toBe(
    'https://app.example',
  );
});

test('restore only distinct, published workspace IDs, even with stale or invalid storage', () => {
  const apps = [
    editor,
    legacy,
    { ...editor, id: 'hidden', published: false },
    { ...editor, id: 'album' },
  ];
  const saved = { ids: ['legacy', 'album', 'album', 'hidden', 'removed', 1, null] };
  expect(restoreTabs(apps, saved, 'editor')).toEqual({ ids: ['album', 'editor'], active: 'editor' });
  for (const id of ['legacy', 'hidden', 'https://other.example', '__proto__', null]) {
    expect(restoreTabs(apps, saved, id)).toEqual({ ids: ['album'], active: null });
  }
  expect(restoreTabs(apps, { ids: 'editor' }, 'album')).toEqual({ ids: ['album'], active: 'album' });
});

test('switching and returning to the launcher keep tabs, closing selects a neighbor', () => {
  const tabs = { ids: ['a', 'b', 'c'], active: 'a' };
  const middle = openTab(tabs, 'b');
  expect(middle.ids).toEqual(tabs.ids);
  expect(openTab(middle, null)).toEqual({ ...tabs, active: null });
  expect(closeTab(tabs, 'b')).toEqual({ ids: ['a', 'c'], active: 'a' });
  const next = closeTab(middle, 'b');
  expect(next).toEqual({ ids: ['a', 'c'], active: 'c' });
  const last = closeTab(next, 'c');
  expect(last).toEqual({ ids: ['a'], active: 'a' });
  expect(closeTab(last, 'a')).toEqual({ ids: [], active: null });
});

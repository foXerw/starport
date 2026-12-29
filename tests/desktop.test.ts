import { expect, test } from 'vitest';
import { createLocalJWKSet, generateKeyPair, exportJWK, SignJWT } from 'jose';
import { accessIdentity } from '../src/server/viewer';
import {
  blank,
  activate,
  applyLayout,
  restoreBoard,
  splitWith,
  dismiss,
  place,
  boxOf,
  bounds,
  setMode,
  preferences,
  remember,
} from '../src/lib/desktop';
import { initialCatalog } from '../src/data/catalog';
import { publishedCatalog } from '../src/lib/catalog';
import { incoming } from '../src/lib/bridge';
const apps = initialCatalog.apps;
test('switching between splits, snapshots and free windows preserves document order', () => {
  const split = splitWith(blank(), 'onepost', 'picmoor');
  const more = activate(split, 'tree');
  expect(more.pair).toEqual(['onepost', 'tree']);
  const windows = setMode(more, 'windows');
  const moved = place(windows, 'tree', { x: 0.8, y: -2, w: 0.5, h: 0.6 });
  expect(boxOf(moved, 'tree')).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.6 });
  const restored = applyLayout(apps, moved, splitWith(blank(), 'picmoor', 'onepost'));
  expect(restored.ids).toEqual(moved.ids);
  expect(restored.pair).toEqual(['picmoor', 'onepost']);
  expect(restored.minimized).toEqual(['tree']);
  expect(dismiss(restored, 'onepost', true).active).toEqual('picmoor');
  expect(bounds({ x: 2, y: -1, w: 3, h: 1 })).toEqual({ x: 0, y: 0, w: 1, h: 1 });
});
test('legacy history, corrupt storage and removed or external apps cannot create arbitrary frames', () => {
  expect(restoreBoard(apps, { ids: ['blog', 'onepost', 'onepost', 'live'] }).ids).toEqual(['onepost']);
  const restored = restoreBoard(apps, splitWith(blank(), 'picmoor', 'hidden'));
  expect(restored.ids).toEqual(['picmoor']);
  expect(restored.pair).toEqual(['picmoor']);
  expect(restoreBoard(apps, null, 'https://example.org').active).toBeNull();
  expect(preferences.safeParse({ wallpaper: 'url(javascript:bad)' }).success).toBe(false);
  const prefs = remember(remember(preferences.parse({}), 'onepost'), 'onepost');
  expect(prefs.recent).toEqual(['onepost']);
  expect(prefs.counts[0].n).toBe(2);
});
test('private audience is filtered before serialization and member lists never leave the admin API', () => {
  const catalog = {
    ...initialCatalog,
    apps: [{ ...apps[0], private: true, members: ['member@example.com'] }],
  };
  expect(publishedCatalog(catalog).apps).toHaveLength(0);
  expect(publishedCatalog(catalog, { email: 'other@example.com', admin: false }).apps).toHaveLength(0);
  expect(publishedCatalog(catalog, { email: 'member@example.com', admin: false }).apps).toHaveLength(1);
  expect(publishedCatalog(catalog, { admin: true }).apps[0]).not.toHaveProperty('members');
});
test('Access accepts a verified audience, rejects a different audience and expired assertions', async () => {
  const pair = await generateKeyPair('RS256');
  const issuer = 'https://test.cloudflareaccess.com';
  const keys = createLocalJWKSet({ keys: [await exportJWK(pair.publicKey)] });
  const issue = (exp: string) =>
    new SignJWT({ email: 'member@example.com' })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer(issuer)
      .setAudience('app')
      .setSubject('123')
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(pair.privateKey);
  const valid = await issue('1h');
  expect(await accessIdentity(valid, issuer, 'app', keys)).toMatchObject({
    admin: false,
    email: 'member@example.com',
  });
  await expect(accessIdentity(valid, issuer, 'different', keys)).rejects.toThrow();
  await expect(accessIdentity(await issue('1s ago'), issuer, 'app', keys)).rejects.toThrow();
});
test('the message broker rejects executable URLs, overlong notifications and unknown commands', () => {
  for (const url of ['data:image/svg+xml,abc', 'javascript:alert(1)', 'https://user:pass@a.test']) {
    expect(
      incoming.safeParse({ type: 'share', payload: { kind: 'image', name: 'x', url } }).success,
    ).toBe(false);
  }
  expect(incoming.safeParse({ type: 'notify', text: 'x'.repeat(181) }).success).toBe(false);
  expect(incoming.safeParse({ type: 'admin' }).success).toBe(false);
  expect(incoming.safeParse({ type: 'share', payload: { kind: 'text', text: 'hello' } }).success).toBe(
    true,
  );
});

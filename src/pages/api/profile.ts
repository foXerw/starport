import type { APIRoute } from 'astro';
import { mkdirSync, readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { json, localWrite, readJson } from '../../server/auth';
import { principal } from '../../server/viewer';
import { profileSchema } from '../../lib/desktop';
export const prerender = false;
const directory = resolve(process.env.DATA_DIR || './data', 'profiles');
const read = (path: string) =>
  existsSync(path) ? profileSchema.parse(JSON.parse(readFileSync(path, 'utf8'))) : null;
export const GET: APIRoute = async (ctx) => {
  const user = await principal(ctx);
  if (!user || ctx.request.headers.get('X-Starport-Profile') !== user.key)
    return json({ error: '请先登录' }, 401);
  try {
    return json(read(resolve(directory, user.key + '.json')));
  } catch {
    return json({ error: '无法读取云端设置' }, 500);
  }
};
export const PUT: APIRoute = async (ctx) => {
  if (!localWrite(ctx)) return json({ error: '无效请求' }, 403);
  const user = await principal(ctx);
  if (!user || ctx.request.headers.get('X-Starport-Profile') !== user.key)
    return json({ error: '请先登录' }, 401);
  const result = profileSchema.safeParse(await readJson(ctx.request, 2 * 1024 * 1024));
  if (!result.success) return json({ error: '请检查布局和壁纸大小' }, 400);
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const path = resolve(directory, user.key + '.json');
    if ((read(path)?.revision ?? 0) !== result.data.revision)
      return json({ error: '另一台设备已更新，请先拉取最新设置' }, 409);
    const next = { ...result.data, revision: result.data.revision + 1 };
    const tmp = path + '.' + randomUUID();
    writeFileSync(tmp, JSON.stringify(next), { flag: 'wx', mode: 0o600, flush: true });
    renameSync(tmp, path);
    return json({ revision: next.revision });
  } catch {
    return json({ error: '无法保存云端设置' }, 500);
  }
};

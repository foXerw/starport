import type { APIRoute } from 'astro';
import { catalogSchema } from '../../lib/catalog';
import { json, localWrite, readJson, signedIn } from '../../server/auth';
import { store } from '../../server/store';
export const prerender = false;

export const PUT: APIRoute = async (ctx) => {
  if (!localWrite(ctx)) return json({ error: '请从本站操作' }, 403);
  if (!signedIn(ctx.cookies)) return json({ error: '登录已过期，请重新登录' }, 401);
  const result = catalogSchema.safeParse(await readJson(ctx.request, 6 * 1024 * 1024));
  if (!result.success) return json({ error: '请检查应用网址、图标、分类和目录大小' }, 400);
  try {
    const updated = store.save(result.data);
    return updated ? json(updated) : json({ error: '目录已在其他窗口更新，请刷新后重试' }, 409);
  } catch (error) {
    console.error('Catalog write failed', error);
    return json({ error: '无法保存，请检查数据目录和写入权限' }, 500);
  }
};

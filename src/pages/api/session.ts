import type { APIRoute } from 'astro';
import { configured, json, localWrite, login, logout, readJson } from '../../server/auth';
export const prerender = false;

// Single-admin service. Bound attempts globally even behind a shared reverse proxy.
let failures: number[] = [];
export const POST: APIRoute = async (ctx) => {
  if (!localWrite(ctx)) return json({ error: '请从本站登录' }, 403);
  if (!configured()) return json({ error: '后台尚未启用' }, 503);
  const body = await readJson(ctx.request, 2048);
  failures = failures.filter((t) => t > Date.now() - 60_000);
  if (failures.length >= 8) return json({ error: '尝试次数过多，请稍后再试' }, 429);
  if (typeof body?.password !== 'string' || !login(ctx, body.password)) {
    failures.push(Date.now());
    return json({ error: '管理密码不正确' }, 401);
  }
  failures = [];
  return json({ ok: true });
};
export const DELETE: APIRoute = (ctx) => {
  if (!localWrite(ctx)) return json({ error: '无效请求' }, 403);
  logout(ctx.cookies);
  return json({ ok: true });
};

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { APIContext, AstroCookies } from 'astro';

const sessions = new Map<string, number>();
const cookie = 'starport_session';
const ttl = 12 * 60 * 60;
const digest = (s: string) => createHash('sha256').update(s).digest();
export const configured = () => (process.env.ADMIN_PASSWORD?.trim().length ?? 0) >= 12;

export function signedIn(cookies: AstroCookies) {
  const key = cookies.get(cookie)?.value;
  return !!key && configured() && (sessions.get(key) || 0) > Date.now();
}
export function logout(cookies: AstroCookies) {
  sessions.delete(cookies.get(cookie)?.value || '');
  cookies.delete(cookie, { path: '/' });
}

export function login(ctx: APIContext, pass: string) {
  if (!configured() || !timingSafeEqual(digest(pass), digest(process.env.ADMIN_PASSWORD!))) return false;
  const now = Date.now();
  for (const [key, expiry] of sessions) if (expiry <= now) sessions.delete(key);
  while (sessions.size >= 20) sessions.delete(sessions.keys().next().value!);
  const key = randomBytes(32).toString('hex');
  sessions.set(key, now + ttl * 1000);
  ctx.cookies.set(cookie, key, {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: ttl,
    secure: ctx.url.protocol === 'https:' || process.env.SITE_URL?.startsWith('https://') === true,
  });
  return true;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

export function localWrite({ request, url }: Pick<APIContext, 'request' | 'url'>) {
  const headers = request.headers;
  const origin = headers.get('origin');
  return (
    headers.get('x-starport') === '1' &&
    (!headers.has('sec-fetch-site') || headers.get('sec-fetch-site') === 'same-origin') &&
    (!origin || origin === url.origin || origin === process.env.SITE_URL?.replace(/\/$/, ''))
  );
}

export async function readJson(request: Request, max: number) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json' || !request.body)
    return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return null;
  }
}

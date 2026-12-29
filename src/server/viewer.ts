import { createHash } from 'node:crypto';
import type { APIContext } from 'astro';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { signedIn } from './auth';
import type { Viewer } from '../lib/desktop';
export type Principal = Viewer & { email?: string };
const sets = new Map<string, JWTVerifyGetKey>();
export async function accessIdentity(
  token: string,
  issuer: string,
  audience: string,
  keys: JWTVerifyGetKey,
): Promise<Principal> {
  const { payload } = await jwtVerify(token, keys, {
    issuer,
    audience,
    algorithms: ['RS256'],
    requiredClaims: ['sub', 'email', 'exp', 'iat'],
  });
  if (
    typeof payload.email !== 'string' ||
    !payload.email.includes('@') ||
    typeof payload.sub !== 'string' ||
    !payload.sub
  )
    throw Error('Invalid identity');
  return {
    key: createHash('sha256')
      .update(issuer + '\0' + payload.sub)
      .digest('hex'),
    name: payload.email,
    email: payload.email.toLowerCase(),
    admin: false,
  };
}
export async function principal(
  ctx: Pick<APIContext, 'cookies' | 'request'>,
): Promise<Principal | null> {
  const admin = signedIn(ctx.cookies);
  const issuer = process.env.ACCESS_ISSUER?.replace(/\/$/, '');
  const audience = process.env.ACCESS_AUD;
  const token = ctx.request.headers.get('Cf-Access-Jwt-Assertion');
  if (token && issuer && audience && /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)) {
    try {
      if (!sets.has(issuer))
        sets.set(
          issuer,
          createRemoteJWKSet(new URL(issuer + '/cdn-cgi/access/certs'), { timeoutDuration: 4500 }),
        );
      return { ...(await accessIdentity(token, issuer, audience, sets.get(issuer)!)), admin };
    } catch {
      /* Never accept unsigned identity headers. */
    }
  }
  return admin ? { key: 'owner', name: '管理员', admin: true } : null;
}

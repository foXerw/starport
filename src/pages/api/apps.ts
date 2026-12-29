import { principal } from '../../server/viewer';
import type { APIRoute } from 'astro';
import { publishedCatalog } from '../../lib/catalog';
import { json } from '../../server/auth';
import { store } from '../../server/store';

export const prerender = false;
export const GET: APIRoute = async (ctx) => {
  const viewer = await principal(ctx);
  return json({
    ...publishedCatalog(store.read(), viewer),
    viewer: viewer?.key ?? null,
    admin: !!viewer?.admin,
  });
};

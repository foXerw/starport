import type { APIRoute } from 'astro';
import { publishedCatalog } from '../../lib/catalog';
import { json } from '../../server/auth';
import { store } from '../../server/store';

export const prerender = false;
export const GET: APIRoute = () => json(publishedCatalog(store.read()));

import type { APIRoute } from 'astro';
import { readFileSync, statSync } from 'node:fs';
import { signedIn, json } from '../../server/auth';
import { report } from '../../lib/microverse';
export const prerender = false;
export const GET: APIRoute = ({ cookies }) => {
  if (!signedIn(cookies)) return json({ error: '请先登录管理后台' }, 401);
  const file = process.env.MICROVERSE_REPORT;
  if (!file) return json(null);
  try {
    if (statSync(file).size > 1024 * 1024) throw Error();
    return json(report.parse(JSON.parse(readFileSync(file, 'utf8'))));
  } catch {
    return json({ error: '无法读取 Microverse 报告，请检查路径和导出任务' }, 503);
  }
};

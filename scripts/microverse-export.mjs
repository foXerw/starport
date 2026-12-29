// Run on the Microverse host. Only the sanitized file needs to be readable by Starport.
import { DatabaseSync } from 'node:sqlite';
import { resolve, dirname } from 'node:path';
import { writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const [, , dbPath, output, baseDomain] = process.argv;
if (!dbPath || !output || resolve(output) === resolve(dbPath))
  throw Error('node scripts/microverse-export.mjs <microverse.db> <report.json> [base-domain]');
const db = new DatabaseSync(dbPath, { readOnly: true });
const tables = new Set(
  db
    .prepare("SELECT name FROM sqlite_master WHERE type='table'")
    .all()
    .map((t) => t.name),
);
const records = (table, columns) =>
  tables.has(table) ? db.prepare('SELECT ' + columns + ' FROM ' + table).all() : [];
const git = new Map(
  records('app_git_source', 'app_id,deployed_commit,remote_commit,last_status').map((row) => [
    row.app_id,
    row,
  ]),
);
const updates = new Set(
  records('app_update_status', 'app_id,pending')
    .filter((row) => row.pending)
    .map((row) => row.app_id),
);
const routes = records('proxy_routes', 'host,target_app_id,target_type').filter(
  (r) => r.target_type === 'app',
);
const services = new Map();
for (const app of records('apps', 'id,name,status,is_default')) {
  const source = git.get(app.id);
  const hosts = routes.filter((r) => r.target_app_id === app.id).map((r) => r.host);
  if (baseDomain) {
    hosts.push(app.name + '.' + baseDomain);
    if (app.is_default) hosts.push(baseDomain);
  }
  for (const host of hosts) {
    if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(host)) continue;
    services.set(host.toLowerCase(), {
      name: app.name,
      host: host.toLowerCase(),
      status: app.status,
      version: /^[0-9a-f]{7,40}$/i.test(source?.deployed_commit)
        ? source.deployed_commit.slice(0, 8)
        : null,
      update:
        updates.has(app.id) ||
        !!(
          source?.remote_commit &&
          source.deployed_commit &&
          source.remote_commit !== source.deployed_commit
        ),
      failed: ['failed', 'error'].includes(source?.last_status),
    });
  }
}
db.close();
if (!tables.has('apps')) throw Error('Missing Microverse apps table');
const tmp = output + '.' + randomUUID();
mkdirSync(dirname(output), { recursive: true, mode: 0o700 });
writeFileSync(tmp, JSON.stringify({ generated: Date.now(), services: [...services.values()] }), {
  mode: 0o600,
  flag: 'wx',
});
renameSync(tmp, output);
console.log('Exported ' + services.size + ' host(s)');

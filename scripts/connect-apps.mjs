// Build opt-in static adapters without modifying either upstream checkout or its server policies.
import { mkdirSync, cpSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
const [parent, onepost, picmoor, out] = process.argv.slice(2);
if (!out)
  throw Error(
    'Usage: node scripts/connect-apps.mjs <starport-origin> <OnePost.html> <picmoor admin assets> <new folder>',
  );
const url = new URL(parent);
if (
  url.origin !== parent ||
  !(
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  )
)
  throw Error('Provide exact HTTPS origin, no path or trailing slash');
const target = resolve(out);
if (existsSync(target)) throw Error('Choose a new output directory');
const adapter = readFileSync(new URL('../integrations/adapter.js', import.meta.url), 'utf8')
  .replace('__STARPORT_ORIGIN__', parent)
  .replaceAll('\r\n', '\n');
const one = readFileSync(onepost, 'utf8');
const pic = readFileSync(join(picmoor, 'index.html'), 'utf8');
if (
  !one.includes('id="pickMedia"') ||
  !one.includes('id="source"') ||
  !one.includes("script-src 'sha256-") ||
  !pic.includes('id="modal"')
)
  throw Error('Unrecognized app version');
mkdirSync(join(target, 'onepost'), { recursive: true });
const hash = createHash('sha256').update(adapter).digest('base64');
writeFileSync(
  join(target, 'onepost/index.html'),
  one
    .replace("script-src 'sha256-", "script-src 'sha256-" + hash + "' 'sha256-")
    .replace('</body>', () => '<script>' + adapter + '</script></body>'),
);
cpSync(picmoor, join(target, 'picmoor'), {
  recursive: true,
  filter: (path) => !path.split('/').at(-1).startsWith('.'),
});
writeFileSync(
  join(target, 'picmoor/index.html'),
  pic.replace('</body>', '<script src="./starport.js"></script></body>'),
);
writeFileSync(join(target, 'picmoor/starport.js'), adapter);
console.log('Created two static builds for ' + parent);

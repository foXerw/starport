import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { initialCatalog } from '../data/catalog';
import { catalogSchema, type Catalog } from '../lib/catalog';

export function catalogStore(directory: string) {
  const path = resolve(directory, 'catalog.json');
  function read(): Catalog {
    if (!existsSync(path)) return catalogSchema.parse(initialCatalog);
    return catalogSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  }
  // Single Node writer. Do not yield between checking the revision and atomic replacement.
  function save(candidate: Catalog): Catalog | null {
    if (candidate.revision !== read().revision) return null;
    const next = catalogSchema.parse({ ...candidate, revision: candidate.revision + 1 });
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    const tmp = path + '.' + randomUUID();
    try {
      writeFileSync(tmp, JSON.stringify(next), { flag: 'wx', mode: 0o600, flush: true });
      renameSync(tmp, path);
    } finally {
      if (existsSync(tmp)) unlinkSync(tmp);
    }
    return next;
  }
  return { read, save };
}
export const store = catalogStore(process.env.DATA_DIR || './data');

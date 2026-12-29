import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile();
process.env.HOST ||= '0.0.0.0';
process.env.PORT ||= '4321';
await import('./dist/server/entry.mjs');

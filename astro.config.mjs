import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import node from '@astrojs/node';
import react from '@astrojs/react';
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile();
const site = process.env.SITE_URL || 'http://localhost:4321';

export default defineConfig({
  site,
  adapter: node({ mode: 'standalone' }),
  integrations: [react(), sitemap({ filter: (page) => !new URL(page).pathname.startsWith('/admin') })],
  vite: {
    plugins: [tailwindcss()],
    server: {
      cors: false,
      fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/catalog.json*'] },
    },
  },
});

import { defineConfig } from 'astro/config';

// Per GitHub Pages in un repo "utente.github.io" lascia SITE_BASE vuoto.
// Per un repo di progetto (utente.github.io/diary-site) imposta SITE_BASE="/diary-site".
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.github.io',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  build: { format: 'directory' },
});

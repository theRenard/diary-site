import { defineConfig } from 'astro/config';

// For GitHub Pages on a "user.github.io" repo, leave SITE_BASE empty.
// For a project repo (user.github.io/diary-site), set SITE_BASE="/diary-site".
export default defineConfig({
  site: process.env.SITE_URL || 'https://example.github.io',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  build: { format: 'directory' },
});

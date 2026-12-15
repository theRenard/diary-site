import { writeFile } from 'node:fs/promises';
import diaryCaptions from './scripts/diary-captions.mjs';
import { defineConfig } from 'astro/config';

// For GitHub Pages on a "user.github.io" repo, leave SITE_BASE empty.
// For a project repo (user.github.io/log), set SITE_BASE="/log".
const site = process.env.SITE_URL || 'https://example.github.io';
const base = process.env.SITE_BASE || '/';
export default defineConfig({
  site,
  base,
  markdown: { rehypePlugins: [diaryCaptions] },
  integrations: [{
    name: 'sitemap',
    hooks: {
      async 'astro:build:done'({ pages, dir }) {
        const root = new URL(base.replace(/\/?$/, '/'), site);
        const urls = pages.map(({ pathname }) => {
          const path = pathname.replace(/^\//, '').replace(/\/?$/, '/');
          const loc = new URL(path === '/' ? '' : path, root).href.replaceAll('&', '&amp;');
          return `<url><loc>${loc}</loc></url>`;
        });
        await writeFile(new URL('sitemap.xml', dir),
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
      },
    },
  }],
  trailingSlash: 'always',
  build: { format: 'directory' },
});

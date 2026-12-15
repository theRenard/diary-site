import type { APIRoute } from 'astro';
import site from '../data/site.json';
import { getWriting, entryUrl, url } from '../lib/diary';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const GET: APIRoute = async ({ site: siteUrl }) => {
  const origin = (siteUrl ?? new URL('https://example.github.io')).origin;
  const entries = (await getWriting()).slice(0, 30);
  const items = entries
    .map((e) => {
      const link = esc(origin + entryUrl(e));
      return `<item><title>${esc(e.data.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${e.data.date.toUTCString()}</pubDate><description>${esc(e.data.summary ?? '')}</description></item>`;
    })
    .join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(site.title)}</title><link>${esc(origin + url())}</link><description>${esc(site.description)}</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};

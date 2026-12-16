// Keep the original media and replace only HTML pages with permanent bookmarks.
import { readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const origin = 'https://therenard.github.io';
for (const file of await readdir('dist', { recursive: true })) {
  if (file !== 'index.html' && !file.endsWith('/index.html')) continue;
  const path = file === 'index.html' ? '/' : '/' + dirname(file).split('/').map(encodeURIComponent).join('/') + '/';
  const target = origin + path;
  await writeFile(join('dist', file), `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="color-scheme" content="dark light">
<title>renard/log has moved</title>
<link rel="canonical" href="${target}">
<script>location.replace("${target}" + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0;url=${target}">
</head><body><a href="${target}">Continue to renard/log</a></body></html>
`);
}

for (const file of ['rss.xml', 'sitemap.xml']) {
  const response = await fetch(origin + '/' + file);
  if (!response.ok) throw new Error(file + ': ' + response.status);
  let xml = await response.text();
  if (!xml.includes(file === 'rss.xml' ? '<rss ' : '<urlset ')) throw new Error('Invalid ' + file);
  // Retain item identifiers for readers subscribed before the move.
  if (file === 'rss.xml') xml = xml.replaceAll('<guid>' + origin + '/', '<guid>' + origin + '/log/');
  await writeFile(join('dist', file), xml);
}

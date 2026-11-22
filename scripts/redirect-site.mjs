// Once the site lives on fantavalanga.com (L2), the old address fantavalanga.expo.app
// (EAS Hosting, which cannot redirect by itself on the free plan) gets pages that send
// people to the same page on the new address, keeping the query (invite codes) and #.
// Usage: npx tsx scripts/redirect-site.mjs dist dist-redirect
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { SITE_ORIGIN } from '../src/constants/site.ts';
import { strings } from '../src/constants/strings.ts';

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('usage: redirect-site.mjs <built dist> <output dir>');

const page = `<!doctype html>
<html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${strings.appName}</title>
<meta name="robots" content="noindex">
<script>location.replace(${JSON.stringify(SITE_ORIGIN)} + location.pathname.replace(/\\.html$/, '') + location.search + location.hash);</script>
</head><body style="background:#0E2240;color:#fff;font-family:sans-serif;text-align:center;padding:40px">
<p>${strings.appName} ora è su <a style="color:#8FD3F4" href="${SITE_ORIGIN}">${SITE_ORIGIN.replace(/^https:\/\//, '')}</a></p>
</body></html>
`;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

let n = 0;
for (const file of walk(from).filter((f) => f.endsWith('.html'))) {
  const target = join(to, relative(from, file));
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, page);
  n++;
}
// Kept as they are: the notification service worker and its icons, so browsers that
// turned notifications on at the old address keep receiving them (a tap opens the old
// address, which sends to the new one).
for (const keep of ['sw.js', 'pwa/icon-192.png', 'manifest.json', 'favicon.ico']) {
  const src = join(from, keep);
  if (!existsSync(src)) continue;
  mkdirSync(dirname(join(to, keep)), { recursive: true });
  copyFileSync(src, join(to, keep));
}
console.log(`${n} redirect pages to ${SITE_ORIGIN}`);

// After `expo export -p web` (single-page output), add the Home Screen tags and copy index.html to one HTML
// file per screen (login.html, pick.html, ...), so that opening or reloading a
// link such as /pick on the hosting works instead of showing "not found".
// The privacy pages also get their text in the HTML itself, for crawlers that do
// not run JavaScript (Facebook checks the privacy URL); the app replaces it.
// Usage: npx tsx scripts/web-routes.mjs dist
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { strings } from '../src/constants/strings.ts';
import { SITE_ORIGIN, STORE_LINKS } from '../src/constants/site.ts';

const distDir = process.argv[2] ?? 'dist';
function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const appDir = 'src/app';

// Home Screen app (manifest, icons, iPhone launch screens; scripts/build-pwa.mjs):
// its tags go in the <head> before index.html is copied to every page.
const indexFile = join(distDir, 'index.html');
const pwaHead = readFileSync('public/pwa/head.html', 'utf8');
// Browsers keep a site's icon for a long time: the "?v=" makes them fetch the logo
// again instead of the old one (raise it whenever the logo changes: 'logo2' is the
// capriola logo of 11/12; Luca saw the old icon in Chrome on Android on 17/12).
const ICON_VERSION = 'logo2';
// Full screen on the iPhone home screen (Apple's guidelines, 18/11): the scene goes under the
// status bar and the home indicator; the safe areas keep the content clear of them.
// The app is in Italian: said to the browser, so that phones do not offer to "translate"
// it (Luca, 23/11: Chrome on the iPhone turned "Classifica della lega" into
// "Classificazione della legge"); translate="no" and the Google tag stop it for good.
const italian = (html) =>
  html
    .replace(/<html lang="[^"]*"/, '<html lang="it" translate="no"')
    .replace('<head>', '<head><meta name="google" content="notranslate">');
const fullScreen = (html) =>
  italian(html).replace('content="width=device-width, initial-scale=1, shrink-to-fit=no"', 'content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"');
const versioned = (html) =>
  fullScreen(html).replace(/href="(\/favicon\.ico|\/manifest\.json|\/pwa\/icon-192\.png|\/pwa\/apple-touch-icon\.png)"/g, `href="$1?v=${ICON_VERSION}"`);
// What search engines show under the site's name (Luca, 02/12: Google showed Expo's
// "You need to enable JavaScript to run this app"): a description in Italian, and the
// same sentence in Italian for browsers without JavaScript.
// Safari on the iPhone shows "Open in the App Store" at the top once the app is public
// (STORE_LINKS.ios set in src/constants/site.ts; the id is the one in eas.json).
const APPLE_APP_ID = '6840581669';
const smartBanner = STORE_LINKS.ios ? `<meta name="apple-itunes-app" content="app-id=${APPLE_APP_ID}">\n` : '';
const described = (html) =>
  html
    .replace('</head>', `<meta name="description" content="${escapeHtml(strings.site.description)}">\n${smartBanner}</head>`)
    .replace(/<noscript>[^<]*<\/noscript>/, `<noscript>${escapeHtml(strings.site.noscript)}</noscript>`);
const index = readFileSync(indexFile, 'utf8');
if (!index.includes('rel="manifest"')) writeFileSync(indexFile, described(versioned(index.replace('</head>', `${pwaHead}\n</head>`))));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const routes = walk(appDir)
  .map((file) => relative(appDir, file).replace(/\.tsx?$/, '').split(sep))
  .filter((parts) => !parts.some((p) => p.startsWith('_') || p.startsWith('+') || p.includes('[')))
  .map((parts) => parts.filter((p) => !/^\(.*\)$/.test(p)))
  .filter((parts) => parts.length > 0 && !(parts.length === 1 && parts[0] === 'index'))
  .map((parts) => ({
    route: (parts.at(-1) === 'index' ? parts.slice(0, -1) : parts).join('/'),
    index: parts.at(-1) === 'index',
  }));

for (const { route, index } of routes) {
  // Nested routes (e.g. admin/bonus) become admin/bonus.html inside their folder;
  // index routes (admin/index) get both admin.html and admin/index.html.
  const targets = [join(distDir, `${route}.html`), ...(index ? [join(distDir, route, 'index.html')] : [])];
  for (const target of targets) {
    mkdirSync(join(target, '..'), { recursive: true });
    copyFileSync(join(distDir, 'index.html'), target);
    console.log(`/${route} -> ${relative(distDir, target)}`);
  }
}

// --- Static text for the legal pages ------------------------------------------

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const legal = strings.legal;
const staticPages = {
  privacy: [
    `<h1>${escape(legal.privacyTitle)}</h1>`,
    `<p>${escape(legal.updated)}</p>`,
    ...legal.privacy.flatMap((section) => [`<h2>${escape(section.title)}</h2>`, ...section.text.map((t) => `<p>${escape(t)}</p>`)]),
  ],
  'eliminazione-dati': [`<h1>${escape(legal.deletionTitle)}</h1>`, ...[...legal.deletion, legal.backups].map((t) => `<p>${escape(t)}</p>`)],
  'elimina-account': [
    `<h1>${escape(strings.deleteAccount.title)}</h1>`,
    `<p>${escape(strings.deleteAccount.intro)}</p>`,
    `<ul>${strings.deleteAccount.what.map((t) => `<li>${escape(t)}</li>`).join('')}</ul>`,
    `<p>${escape(legal.backups)}</p>`,
    `<p>${escape(strings.deleteAccount.final)}</p>`,
    ...strings.deleteAccount.howTo.map((t) => `<p>${escape(t)}</p>`),
  ],
};
for (const [route, html] of Object.entries(staticPages)) {
  const file = join(distDir, `${route}.html`);
  const page = readFileSync(file, 'utf8');
  const filled = page.replace('<div id="root"></div>', `<div id="root"><main style="font-family:sans-serif;max-width:720px;margin:auto;padding:16px">${html.join('')}</main></div>`);
  if (filled === page) throw new Error(`no root element in ${file}`);
  writeFileSync(file, filled);
  console.log(`/${route}: static text added`);
}

// --- Link previews (Open Graph) for WhatsApp and the social apps ---------------
// The invite page gets its own title; per-league details (name, number of teams)
// need a server that reads the database and are not available with this hosting yet.
const og = (title, description) =>
  [
    `<meta property="og:site_name" content="${escape(strings.appName)}">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    '<meta property="og:type" content="website">',
    `<meta property="og:image" content="${SITE_ORIGIN}/pwa/og.png?v=${ICON_VERSION}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta name="twitter:card" content="summary_large_image">',
  ].join('\n');
for (const [file, title, description] of [
  ['index.html', strings.appName, strings.tagline],
  ['join.html', strings.leagues.ogTitle, strings.leagues.ogDescription],
]) {
  const path = join(distDir, file);
  const page = readFileSync(path, 'utf8');
  if (!page.includes('og:title')) writeFileSync(path, page.replace('</head>', `${og(title, description)}\n</head>`));
  console.log(`/${file}: link preview added`);
}

// --- Sitemap and robots.txt for search engines (02/12, Google Search Console) --
// Only the pages anyone can open without signing in.
const PUBLIC_PAGES = ['', 'scopri', 'rules', 'privacy'];
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(distDir, 'sitemap.xml'),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...PUBLIC_PAGES.map((p) => `  <url><loc>${SITE_ORIGIN}/${p}</loc><lastmod>${today}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n'),
);
writeFileSync(join(distDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`);
console.log('sitemap.xml and robots.txt written');

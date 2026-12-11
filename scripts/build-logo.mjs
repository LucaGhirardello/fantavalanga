// Icons from the logo (scripts/logo/logo.mjs): app icon, Android adaptive icon,
// favicon, launch screen and the link preview image. Then run build-pwa.mjs for
// the web app icons. Usage: node scripts/build-logo.mjs && node scripts/build-pwa.mjs
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

import { logoParts, logoSvg } from './logo/logo.mjs';
import { wordmarkPaths } from './logo/wordmark.mjs';

const IMG = 'assets/images';
// The SVG is drawn directly at the wanted size (sharp/librsvg).
const png = (size, background = true) => sharp(Buffer.from(logoSvg({ size, background }))).png();

// Vector source, kept next to the PNGs.
writeFileSync(`${IMG}/logo.svg`, logoSvg({ size: 1024 }));

await png(1024).toFile(`${IMG}/icon.png`);
// Android: night blue and stars behind; the skier in front, shrunk into the middle 2/3
// that Android never crops (the launchers cut the icon into a circle or a squircle).
const parts = logoParts();
const bgOnly = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs>${parts.defs}</defs>${parts.bg}</svg>`;
await sharp(Buffer.from(bgOnly)).png().toFile(`${IMG}/android-icon-background.png`);
const front = await sharp(Buffer.from(logoSvg({ size: 620, background: false }))).png().toBuffer();
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: front, left: 202, top: 202 }])
  .png()
  .toFile(`${IMG}/android-icon-foreground.png`);
// Favicon: small, with rounded corners as on the home screen.
const rounded = (size, radius) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}"/></svg>`);
const fav = await sharp(await png(192).toBuffer()).composite([{ input: rounded(192, 42), blend: 'dest-in' }]).png().toBuffer();
await sharp(fav).resize(48, 48).png().toFile(`${IMG}/favicon.png`);
// Launch screen image: the icon with rounded corners (on night blue, see app.json).
await sharp(await png(1024).toBuffer())
  .composite([{ input: rounded(1024, 226), blend: 'dest-in' }])
  .png()
  .toFile(`${IMG}/splash-icon.png`);

// Link preview (WhatsApp, Facebook, search results): 1200x630, logo and name on night blue.
const icon = await sharp(await png(360).toBuffer()).composite([{ input: rounded(360, 80), blend: 'dest-in' }]).png().toBuffer();
// The name as drawn paths in Fredoka (scripts/logo/wordmark.mjs), on the logo's baseline.
const name = wordmarkPaths(84, 500, 300);
const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="#0E2240"/>
  <path fill="#8FD3F4" d="${name.first}"/><path fill="#FFFFFF" d="${name.rest}"/>
  <text x="504" y="372" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" fill="#C9D6EA">Il fantasy game della Coppa del Mondo</text>
  <text x="504" y="418" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" fill="#C9D6EA">di sci alpino</text>
</svg>`);
await sharp(text).composite([{ input: icon, left: 100, top: 135 }]).png().toFile('public/pwa/og.png');
console.log('logo: icon, Android, favicon, splash, og image written');

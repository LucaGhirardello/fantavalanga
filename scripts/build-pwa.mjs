// Web app manifest, icons and iPhone launch screens (SPEC 5b, E5): what the
// phone needs to add the app to the Home Screen (and, on iPhone, for web push).
// Writes public/ (copied as it is into the exported site). Run again after
// changing the icon or the colours:
//   node scripts/build-pwa.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

import { APP_NAME } from '../src/constants/strings.ts';

const ICON = 'assets/images/icon.png';
const NAVY = '#0E2240';
const OUT = 'public';
mkdirSync(`${OUT}/pwa`, { recursive: true });

for (const size of [192, 512]) await sharp(ICON).resize(size, size).png().toFile(`${OUT}/pwa/icon-${size}.png`);
// Maskable icon: phones crop it into a circle, so the Android layers (skier shrunk into the
// middle on night blue) and not the full logo, whose skis reach the corners.
const layers = await sharp('assets/images/android-icon-background.png')
  .composite([{ input: 'assets/images/android-icon-foreground.png' }])
  .png()
  .toBuffer();
await sharp(layers).resize(512, 512).png().toFile(`${OUT}/pwa/icon-maskable-512.png`);
await sharp(ICON).resize(180, 180).flatten({ background: '#FFFFFF' }).png().toFile(`${OUT}/pwa/apple-touch-icon.png`);

// Launch screens for common iPhones (portrait): the icon on night blue.
export const SPLASHES = [
  [1290, 2796, 3, 430, 932],
  [1179, 2556, 3, 393, 852],
  [1284, 2778, 3, 428, 926],
  [1170, 2532, 3, 390, 844],
  [1125, 2436, 3, 375, 812],
  [1242, 2688, 3, 414, 896],
  [828, 1792, 2, 414, 896],
  [750, 1334, 2, 375, 667],
];
const icon = await sharp(ICON).resize(360, 360).png().toBuffer();
for (const [w, h] of SPLASHES) {
  await sharp({ create: { width: w, height: h, channels: 4, background: NAVY } })
    .composite([{ input: icon, gravity: 'center' }])
    .png()
    .toFile(`${OUT}/pwa/splash-${w}x${h}.png`);
}

writeFileSync(
  `${OUT}/manifest.json`,
  JSON.stringify(
    {
      name: APP_NAME,
      short_name: APP_NAME,
      description: 'Il fantasy game della Coppa del Mondo di sci alpino',
      lang: 'it',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: NAVY,
      theme_color: NAVY,
      icons: [
        { src: '/pwa/icon-192.png?v=logo2', sizes: '192x192', type: 'image/png' },
        { src: '/pwa/icon-512.png?v=logo2', sizes: '512x512', type: 'image/png' },
        { src: '/pwa/icon-maskable-512.png?v=logo2', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  ),
);

// The tags web-routes.mjs puts in the <head> of every page.
const splashTags = SPLASHES.map(
  ([w, h, r, dw, dh]) =>
    `<link rel="apple-touch-startup-image" media="(device-width: ${dw}px) and (device-height: ${dh}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="/pwa/splash-${w}x${h}.png">`,
);
writeFileSync(
  `${OUT}/pwa/head.html`,
  [
    '<link rel="manifest" href="/manifest.json">',
    // Search engines and browsers pick the biggest icon they find (the logo, not Expo's).
    '<link rel="icon" type="image/png" sizes="192x192" href="/pwa/icon-192.png">',
    `<meta name="theme-color" content="${NAVY}">`,
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    `<meta name="apple-mobile-web-app-title" content="${APP_NAME}">`,
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    '<link rel="apple-touch-icon" href="/pwa/apple-touch-icon.png">',
    ...splashTags,
  ].join('\n'),
);
console.log('PWA files written to public/');

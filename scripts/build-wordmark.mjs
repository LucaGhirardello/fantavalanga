// The wordmark as files, for emails and link previews: SVG (drawn paths, no font needed)
// and transparent PNG at 2x, dark (for night blue) and light (for white) versions.
// Usage: node scripts/build-wordmark.mjs
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

import { wordmarkSvg } from './logo/wordmark.mjs';

const OUT = 'assets/grafica/marchio';
for (const tone of ['dark', 'light']) {
  const { svg } = wordmarkSvg({ size: 100, tone });
  writeFileSync(`${OUT}/fantavalanga-${tone}.svg`, svg);
  // 2x of a 48 px tall name: sharp keeps the transparent background.
  const big = wordmarkSvg({ size: 96, tone });
  await sharp(Buffer.from(big.svg)).png().toFile(`${OUT}/fantavalanga-${tone}@2x.png`);
}
console.log('wordmark: SVG and PNG @2x, dark and light, written to', OUT);

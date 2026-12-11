// The wordmark as drawn paths (no font needed to show it): "Fanta" + "Valanga" in Fredoka
// SemiBold, letter spacing -0.01 em (Luca, 11/12/2026). Used by build-wordmark.mjs (files for
// emails and previews) and build-logo.mjs (link preview image).
import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

const FONT = 'node_modules/@expo-google-fonts/fredoka/600SemiBold/Fredoka_600SemiBold.ttf';
const buf = readFileSync(FONT);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));

export const WORDMARK_COLORS = {
  dark: { first: '#8FD3F4', rest: '#FFFFFF' },
  light: { first: '#5AAFDD', rest: '#0E2240' },
};

function run(text, x, baseline, size) {
  const spacing = -0.01 * size;
  let d = '';
  for (const glyph of font.stringToGlyphs(text)) {
    d += glyph.getPath(x, baseline, size).toPathData(2);
    x += (glyph.advanceWidth / font.unitsPerEm) * size + spacing;
  }
  return { d, x };
}

/** Paths of the name at `size` px, from (x, baseline): { first, rest, width }. */
export function wordmarkPaths(size, x = 0, baseline = size) {
  const a = run('Fanta', x, baseline, size);
  const b = run('Valanga', a.x, baseline, size);
  return { first: a.d, rest: b.d, width: b.x - x };
}

/** A whole SVG document of the name, tight around it, transparent. */
export function wordmarkSvg({ size = 100, tone = 'dark' } = {}) {
  const asc = (font.ascender / font.unitsPerEm) * size;
  const desc = (-font.descender / font.unitsPerEm) * size;
  const pad = size * 0.06;
  const p = wordmarkPaths(size, pad, pad + asc);
  const w = Math.ceil(p.width + pad * 2), h = Math.ceil(asc + desc + pad * 2);
  const c = WORDMARK_COLORS[tone];
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title>FantaValanga</title><path fill="${c.first}" d="${p.first}"/><path fill="${c.rest}" d="${p.rest}"/></svg>`,
    width: w,
    height: h,
  };
}

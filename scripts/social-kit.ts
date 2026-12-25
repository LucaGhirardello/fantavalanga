// Social content kits (promotion plan, 24/12/2026). Run by the "Social kit" GitHub workflow
// three times a day: it asks src/social/plan.ts which kits are due (preview before a lineup
// lock, results after a race day) and writes each one in its own folder:
//   post.png   1080×1350 for Instagram and Facebook posts
//   storia.png 1080×1920 for stories, Reels covers and WhatsApp status
//   testi.md   captions (Instagram, Facebook, WhatsApp), alt text and when to post
// Only public, aggregated data: races, results, athletes and counts. Never team or user names.
//
//   npm run social -- --out social              kits due now, skipping folders already in --out
//   npm run social -- --round 11 --out social   the preview of round 11 again
//   npm run social -- --date 2027-01-17         the results of that day again
// Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in the environment, or --fixture <file.json>.

import { createClient } from '@supabase/supabase-js';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error opentype.js ships no types
import opentype from 'opentype.js';
import sharp from 'sharp';

import type { Database } from '@/lib/database.types';
import { dueKits, previewId, resultsId, type Kit, type KitRace, type KitRound } from '@/social/plan';
import {
  dateRange, lockText, longDay, percent, previewTexts, raceLines, raceName, resultsTexts, SITE, winnerShareText,
  type KitAthlete, type KitTexts, type PreviewData, type RaceSummary, type ResultsData,
} from '@/social/texts';
import { skierSvg } from '@/grafica/index';
import { must, readAll } from '@/sync/recompute';

import { logoSvg } from './logo/logo.mjs';
import { wordmarkPaths } from './logo/wordmark.mjs';

// ---------- command line ----------

const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT = arg('out') ?? 'social';
const FORCE_ROUND = arg('round') ? Number(arg('round')) : undefined;
const FORCE_DATE = arg('date');
const NOW = arg('now') ? new Date(arg('now')!) : new Date();

const FIXTURE = arg('fixture'); // a JSON file with the same rows, to try the kits without the database

// ---------- drawing ----------

const NIGHT = '#0E2240', ICE = '#8FD3F4', WHITE = '#FFFFFF', SOFT = 'rgba(255,255,255,0.72)';
const W = 1080;
/** Text starts this far from the edge (inside the glass card, which starts at CARD_X). */
const PAD = 92, CARD_X = 52;

type Glyph = { advanceWidth: number; getPath(x: number, y: number, size: number): { toPathData(decimals: number): string } };
type Font = {
  charToGlyphIndex(ch: string): number;
  charToGlyph(ch: string): Glyph;
  unitsPerEm: number;
  tables: { os2: { sCapHeight: number } };
};

function loadFont(file: string): Font {
  const buf = readFileSync(`node_modules/@expo-google-fonts/${file}`);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
}
// Fredoka only for the title (and the wordmark, drawn apart); every other text in Inter,
// plain and easy to read when small (Luca, 26/12/2026).
const FONTS = {
  title: loadFont('fredoka/600SemiBold/Fredoka_600SemiBold.ttf'),
  regular: loadFont('inter/400Regular/Inter_400Regular.ttf'),
  medium: loadFont('inter/500Medium/Inter_500Medium.ttf'),
  semibold: loadFont('inter/600SemiBold/Inter_600SemiBold.ttf'),
};
type Face = keyof typeof FONTS;

/** Letters the font lacks (Fredoka has no č…) lose their accent instead of showing a box. */
function printable(font: Font, text: string): string {
  return [...text].map((ch) => (font.charToGlyphIndex(ch) > 0 ? ch : ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).join('');
}

/**
 * The letters of a line one by one, and its width. Not opentype.js's own
 * getPath: it stops on Inter's contextual substitutions, which it does not support.
 */
function layout(text: string, size: number, face: Face): { glyphs: { glyph: Glyph; x: number }[]; width: number } {
  const font = FONTS[face];
  const k = size / font.unitsPerEm;
  const glyphs: { glyph: Glyph; x: number }[] = [];
  let x = 0;
  for (const ch of printable(font, text.normalize('NFC'))) {
    const glyph = font.charToGlyph(ch);
    glyphs.push({ glyph, x });
    x += glyph.advanceWidth * k;
  }
  return { glyphs, width: x };
}

function measure(text: string, size: number, face: Face): number {
  return layout(text, size, face).width;
}

/** From the middle of a line of capitals or digits down to its baseline, at `size`. */
function halfCap(size: number, face: Face): number {
  const font = FONTS[face];
  return (font.tables.os2.sCapHeight / font.unitsPerEm) * size / 2;
}

type Anchor = 'start' | 'middle' | 'end';
type TextOptions = { face?: Face; fill?: string; anchor?: Anchor; maxWidth?: number; middle?: boolean };
/**
 * Text as a path (no font needed to show the picture), shrunk then cut with "…" to fit maxWidth.
 * `y` is the baseline or, with `middle`, the height the capitals are centred on.
 */
function text(t: string, x: number, y: number, size: number, opts: TextOptions = {}): string {
  const face = opts.face ?? 'medium';
  const max = opts.maxWidth ?? W - 2 * PAD;
  let s = size;
  while (measure(t, s, face) > max && s > size * 0.72) s -= 1;
  let str = t;
  while (measure(str, s, face) > max && str.length > 4) str = `${str.slice(0, -2).trimEnd()}…`;
  const { glyphs, width } = layout(str, s, face);
  const left = opts.anchor === 'middle' ? x - width / 2 : opts.anchor === 'end' ? x - width : x;
  const base = opts.middle ? y + halfCap(s, face) : y;
  const d = glyphs.map(({ glyph, x: dx }) => glyph.getPath(left + dx, base, s).toPathData(1)).join('');
  return `<path fill="${opts.fill ?? WHITE}" d="${d}"/>`;
}

type Block =
  | { type: 'kicker'; text: string }
  | { type: 'title'; text: string }
  | { type: 'heading'; text: string }
  | { type: 'line'; text: string; soft?: boolean }
  | { type: 'pill'; text: string }
  | { type: 'gap'; size: number };

const SIZES = { kicker: 34, title: 74, heading: 38, line: 33, pill: 32 };

function blockHeight(b: Block, scale: number): number {
  switch (b.type) {
    case 'kicker': return 60 * scale;
    case 'title': return 96 * scale;
    case 'heading': return 66 * scale;
    case 'line': return 52 * scale;
    case 'pill': return 100 * scale;
    case 'gap': return b.size * scale;
  }
}

function drawBlocks(blocks: Block[], y0: number, scale: number): { svg: string; end: number } {
  let y = y0, svg = '';
  const x = PAD;
  for (const b of blocks) {
    const h = blockHeight(b, scale);
    switch (b.type) {
      case 'kicker': svg += text(b.text.toUpperCase(), x, y + 40 * scale, SIZES.kicker * scale, { face: 'semibold', fill: ICE }); break;
      case 'title': svg += text(b.text, x, y + 72 * scale, SIZES.title * scale, { face: 'title' }); break;
      case 'heading': svg += text(b.text, x, y + 50 * scale, SIZES.heading * scale, { face: 'semibold', fill: ICE }); break;
      case 'line': svg += text(b.text, x, y + 38 * scale, SIZES.line * scale, { face: b.soft ? 'regular' : 'medium', fill: b.soft ? SOFT : WHITE }); break;
      case 'pill': {
        const ph = 76 * scale;
        svg += `<rect x="${x}" y="${y + 8 * scale}" width="${W - 2 * x}" height="${ph}" rx="${ph / 2}" fill="${ICE}"/>`;
        svg += text(b.text, W / 2, y + 8 * scale + ph / 2, SIZES.pill * scale, { face: 'semibold', middle: true, fill: NIGHT, anchor: 'middle', maxWidth: W - 2 * x - 48 });
        break;
      }
      case 'gap': break;
    }
    y += h;
  }
  return { svg, end: y };
}

/** An athlete drawn under the card: on the snow (most chosen) or on the podium (results). */
type Figure = { gender: 'M' | 'F'; nation: string; name: string; note?: string; rank?: number; pose?: 'stand' | 'ready' | 'tuck' };

const SCENES = 'assets/grafica/sfondi';
const sceneFile = (scene: string) => {
  const file = join(SCENES, `${scene}.svg`);
  return existsSync(file) ? file : join(SCENES, 'normale.svg');
};

/** The venue scene of the app, filling the picture (the scenes are drawn 330×700). */
async function scenePng(scene: string, height: number): Promise<Buffer> {
  const density = Math.ceil(72 * Math.max(W / 330, height / 700));
  return sharp(readFileSync(sceneFile(scene)), { density }).resize(W, height, { fit: 'cover', position: 'centre' }).png().toBuffer();
}

/** The app's skier (same drawing engine) with the suit of the nation, `h` pixels tall. */
async function skierPng(f: Figure, h: number): Promise<Buffer> {
  const svg = skierSvg({ gender: f.gender, nation: f.nation, pose: f.pose ?? (f.rank === 1 ? 'ready' : 'stand') });
  return sharp(Buffer.from(svg), { density: Math.ceil((72 * h) / 57) }).resize({ height: h }).png().toBuffer();
}

function flagSvg(nation: string, x: number, y: number, w: number): string {
  const file = `assets/grafica/bandiere/${nation.toUpperCase()}.svg`;
  if (!existsSync(file)) return '';
  const raw = readFileSync(file, 'utf8');
  // Flags are drawn on their own viewBox (most are 30×20, a few 640×480 like Albania).
  const vb = /viewBox="([^"]+)"/.exec(raw.match(/^<svg[^>]*>/)?.[0] ?? '')?.[1] ?? '0 0 30 20';
  const [, , vw, vh] = vb.split(/\s+/).map(Number);
  const inner = raw.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/xlink:href=/g, 'href=');
  const h = (w * 2) / 3;
  const id = `fc${Math.round(x)}${Math.round(y)}`;
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="xMidYMid slice"><clipPath id="${id}"><rect width="${vw}" height="${vh}" rx="${vw / 10}"/></clipPath><g clip-path="url(#${id})">${inner}</g></svg>`;
}

const GLASS = 'rgba(14,34,64,0.66)', GLASS_EDGE = 'rgba(255,255,255,0.28)';

/** A soft dark glow under a label on the snow, so it reads without a box around it. */
function softShadow(cx: number, cy: number, w: number, h: number): string {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2}" ry="${h / 2}" fill="${NIGHT}" opacity="0.62" filter="url(#soft)"/>`;
}
const SOFT_FILTER = '<filter id="soft" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="18"/></filter>';
/** Same-nation athletes side by side get different poses, so they do not look copied. */
function varyPoses<T extends { nation: string; pose?: Figure['pose'] }>(items: T[]): T[] {
  const poses: NonNullable<Figure['pose']>[] = ['stand', 'ready', 'tuck'];
  return items.map((it, i) => (it.pose || !items.slice(0, i).some((o) => o.nation === it.nation) ? it : { ...it, pose: poses[i % 3] }));
}

/**
 * A whole picture in the app's look: the venue scene, the name on a glass pill, the texts
 * on a glass card, the athletes under it (on a podium for results), the link at the foot.
 */
async function picture(blocks: Block[], scene: string, figures: Figure[], height: number): Promise<Buffer> {
  const story = height > 1500;
  const headTop = story ? 120 : 44;
  const foot = height - (story ? 150 : 70);
  const cardTop = headTop + 130;
  // A day with many races is drawn smaller, so that the card never covers the link.
  const fullHeight = blocks.reduce((h, b) => h + blockHeight(b, 1), 0);
  const scale = Math.min(story ? 1.08 : 0.92, (foot - 62 - 24 - 56 - cardTop) / fullHeight);
  const bodyHeight = blocks.reduce((h, b) => h + blockHeight(b, scale), 0);
  const cardHeight = bodyHeight + 56;
  const cardBottom = cardTop + cardHeight;
  const body = drawBlocks(blocks, cardTop + 24, scale);

  // Name on a glass pill, top left (logo composited on it).
  const mark = wordmarkPaths(54, CARD_X + 124, headTop + 70);
  let svg = `<rect x="${CARD_X}" y="${headTop}" width="${mark.width + 160}" height="104" rx="52" fill="${GLASS}" stroke="${GLASS_EDGE}" stroke-width="2"/>`;
  svg += `<path fill="${ICE}" d="${mark.first}"/><path fill="${WHITE}" d="${mark.rest}"/>`;
  svg += `<rect x="${CARD_X}" y="${cardTop}" width="${W - 2 * CARD_X}" height="${cardHeight}" rx="44" fill="${GLASS}" stroke="${GLASS_EDGE}" stroke-width="2"/>`;
  svg += body.svg;

  // Athletes between the card and the link.
  const composites: sharp.OverlayOptions[] = [];
  const zoneTop = cardBottom + 24, zoneBottom = foot - 96;
  const podium = figures.some((f) => f.rank !== undefined);
  const labelH = 92;
  if (figures.length > 0 && zoneBottom - zoneTop > 220) {
    const cols = [W * 0.2, W * 0.5, W * 0.8];
    const order = podium ? [1, 0, 2] : [0, 1, 2]; // podium: 2nd left, 1st centre, 3rd right
    const steps = podium ? [0.3, 0.2, 0.12] : [0, 0, 0];
    const colW = 300;
    const room = zoneBottom - zoneTop - labelH;
    const skierH = Math.round(Math.min(room * (podium ? 0.72 : 0.92), story ? 460 : 300));
    for (let i = 0; i < Math.min(figures.length, 3); i++) {
      const f = figures[i];
      const cx = cols[order[i]];
      const block = podium ? Math.max(76, Math.round(room * steps[i])) : 0;
      const base = zoneBottom - labelH; // top of the name label
      const feet = base - block;
      if (podium) {
        svg += `<rect x="${cx - colW / 2 + 8}" y="${feet}" width="${colW - 16}" height="${block + 8}" rx="14" fill="${i === 0 ? ICE : 'rgba(255,255,255,0.86)'}"/>`;
        svg += text(String(f.rank ?? i + 1), cx, feet + block / 2, Math.min(70, block * 0.74), { face: 'semibold', middle: true, fill: NIGHT, anchor: 'middle' });
      }
      // Name label with the flag.
      const lw = colW - 16;
      svg += `<rect x="${cx - lw / 2}" y="${base + 8}" width="${lw}" height="${labelH - 8}" rx="22" fill="${GLASS}" stroke="${GLASS_EDGE}" stroke-width="2"/>`;
      svg += flagSvg(f.nation, cx - lw / 2 + 18, base + 24, 39);
      svg += text(f.name, cx - lw / 2 + 68, base + 50, 29, { face: 'semibold', maxWidth: lw - 84 });
      if (f.note) svg += text(f.note, cx - lw / 2 + 68, base + 80, 22, { fill: ICE, maxWidth: lw - 84 });
      const png = await skierPng(f, skierH);
      const meta = await sharp(png).metadata();
      composites.push({ input: png, left: Math.round(cx - (meta.width ?? 0) / 2), top: Math.round(feet - skierH + skierH * 0.04) });
    }
  }

  // Link at the foot.
  svg += `<rect x="${W / 2 - 330}" y="${foot - 62}" width="660" height="92" rx="46" fill="${ICE}"/>`;
  svg += text(`Gioca gratis su ${SITE}`, W / 2, foot - 16, 37, { face: 'semibold', middle: true, fill: NIGHT, anchor: 'middle', maxWidth: 600 });

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}">${svg}</svg>`;
  // The app icon, round, at the left of the name pill.
  const round = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="84" height="84"><circle cx="42" cy="42" r="42"/></svg>');
  const logo = await sharp(Buffer.from(logoSvg({ size: 84 }))).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
  return sharp(await scenePng(scene, height))
    .composite([{ input: Buffer.from(overlay) }, { input: logo, left: CARD_X + 18, top: headTop + 10 }, ...composites])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// ---------- poster layout (design A, 26/12/2026) ----------
// One message per picture: date and big title on the calm sky, athletes large in the middle,
// a compact glass card with at most a few short lines, the link and the name at the foot.

type PosterRow = string | [string, string];
type Poster = {
  scene: string;
  height: number;
  kicker: string;
  title: string;
  subtitle?: string;
  /** Small label above the athletes (e.g. "I più scelti"). */
  label?: string;
  figures: Figure[];
  /** Podium blocks under the athletes (results); otherwise a round badge with `badges`. */
  podium?: boolean;
  badges?: boolean;
  rows?: PosterRow[];
  pill?: string;
};

async function poster(p: Poster): Promise<Buffer> {
  const H = p.height;
  const story = H > 1500;
  // Instagram covers ~250 px at the top and bottom of a story.
  const top = story ? 270 : 150;
  const bottom = story ? H - 270 : H - 60;
  let svg = '';
  // Legibility: night shade on the sky behind the title and on the snow behind the card.
  svg += `<defs><linearGradient id="sh" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${NIGHT}" stop-opacity="0.78"/>
    <stop offset="${story ? 0.2 : 0.18}" stop-color="${NIGHT}" stop-opacity="0.5"/>
    <stop offset="${story ? 0.34 : 0.36}" stop-color="${NIGHT}" stop-opacity="0"/>
    <stop offset="${story ? 0.55 : 0.58}" stop-color="${NIGHT}" stop-opacity="0"/>
    <stop offset="1" stop-color="${NIGHT}" stop-opacity="0.82"/></linearGradient></defs>`;
  svg += `<defs>${SOFT_FILTER}</defs><rect width="${W}" height="${H}" fill="url(#sh)"/>`;

  // Head: date (kicker), big title, optional subtitle, all centred.
  let y = top;
  svg += text(p.kicker.toUpperCase(), W / 2, y + 30, story ? 34 : 30, { face: 'semibold', fill: ICE, anchor: 'middle', maxWidth: W - 120 });
  y += story ? 62 : 52;
  const titleSize = story ? 108 : 96;
  for (const line of p.title.split('\n')) {
    svg += text(line, W / 2, y + titleSize * 0.82, titleSize, { face: 'title', anchor: 'middle', maxWidth: W - 100 });
    y += titleSize * 1.08;
  }
  if (p.subtitle) {
    svg += text(p.subtitle, W / 2, y + 30, story ? 38 : 34, { face: 'medium', anchor: 'middle', maxWidth: W - 120 });
    y += story ? 60 : 52;
  }

  // Foot: the site, small and plain (the link sticker and the caption do the selling).
  const linkH = story ? 60 : 56;
  const linkTop = bottom - linkH;
  svg += text(SITE, W / 2, linkTop + linkH / 2, story ? 36 : 32, { face: 'semibold', middle: true, fill: ICE, anchor: 'middle' });

  const rows = p.rows ?? [];
  const rowH = story ? 56 : 50, rowSize = story ? 34 : 31;
  const pillH = p.pill ? (story ? 64 : 58) : 0;
  const cardPad = 30;
  const cardH = rows.length || p.pill ? cardPad * 2 + rows.length * rowH + (p.pill ? pillH + (rows.length ? 18 : 0) : 0) : 0;
  const cardTop = linkTop - 28 - cardH;
  if (cardH) {
    // Two-column rows are centred as one block; the card hugs its content.
    const dateW = story ? 230 : 210;
    const pairW = Math.max(0, ...rows.filter((r): r is [string, string] => typeof r !== 'string').map((r) => dateW + measure(r[1], rowSize, 'medium')));
    const pairX = Math.max(PAD, W / 2 - pairW / 2);
    const contentW = Math.max(pairW, ...rows.filter((r): r is string => typeof r === 'string').map((r) => measure(r, rowSize, 'medium')), p.pill ? measure(p.pill, story ? 34 : 31, 'semibold') : 0);
    const cw = Math.min(W - 2 * CARD_X, contentW + 2 * 56);
    svg += `<rect x="${W / 2 - cw / 2}" y="${cardTop}" width="${cw}" height="${cardH}" rx="36" fill="${GLASS}" stroke="${GLASS_EDGE}" stroke-width="2"/>`;
    let ry = cardTop + cardPad;
    for (const r of rows) {
      const mid = ry + rowH / 2;
      if (typeof r === 'string') {
        svg += text(r, W / 2, mid, rowSize, { face: 'medium', middle: true, anchor: 'middle', maxWidth: W - 2 * PAD });
      } else {
        svg += text(r[0], pairX, mid, rowSize, { face: 'semibold', middle: true, fill: ICE, maxWidth: dateW - 10 });
        svg += text(r[1], pairX + dateW, mid, rowSize, { face: 'medium', middle: true, maxWidth: W - PAD - pairX - dateW });
      }
      ry += rowH;
    }
    if (p.pill) {
      if (rows.length) ry += 18;
      svg += text(p.pill, W / 2, ry + pillH / 2, story ? 34 : 31, { face: 'semibold', middle: true, fill: WHITE, anchor: 'middle', maxWidth: W - 2 * PAD - 30 });
    }
  }

  // Athletes: as large as the room between head and card allows.
  const composites: sharp.OverlayOptions[] = [];
  let zoneTop = y + (story ? 40 : 24);
  if (p.label) {
    svg += text(p.label.toUpperCase(), W / 2, zoneTop + 26, story ? 30 : 26, { face: 'semibold', fill: WHITE, anchor: 'middle' });
    zoneTop += story ? 52 : 44;
  }
  const zoneBottom = (cardH ? cardTop : linkTop) - 22;
  const labelH = story ? 104 : 90;
  const n = Math.min(p.figures.length, 3);
  if (n > 0) {
    const cols = n === 1 ? [W / 2] : n === 2 ? [W * 0.3, W * 0.7] : [W * 0.18, W * 0.5, W * 0.82];
    const order = p.podium && n === 3 ? [1, 0, 2] : [0, 1, 2];
    const colW = n === 3 ? 330 : 380;
    const room = zoneBottom - zoneTop - labelH;
    const steps = p.podium ? [0.24, 0.15, 0.08] : [0, 0, 0];
    const blockMax = p.podium ? Math.round(room * steps[0]) : 0;
    const skierH = Math.round(Math.min(room - blockMax - 4, (story ? (p.podium ? 520 : 560) : 360)));
    for (let i = 0; i < n; i++) {
      const f = p.figures[i];
      const cx = cols[order[i]];
      const base = zoneBottom - labelH;
      const block = p.podium ? Math.max(70, Math.round(room * steps[i])) : 0;
      const feet = base - block;
      if (p.podium) {
        svg += `<rect x="${cx - colW / 2 + 14}" y="${feet}" width="${colW - 28}" height="${block + 6}" rx="16" fill="${i === 0 ? ICE : 'rgba(255,255,255,0.88)'}"/>`;
        svg += text(String(f.rank ?? i + 1), cx, feet + block / 2, Math.min(story ? 80 : 68, block * 0.7), { face: 'title', middle: true, fill: NIGHT, anchor: 'middle' });
      }
      const lw = colW - 20;
      const lx = cx - lw / 2;
      svg += softShadow(cx, base + 8 + (labelH - 8) / 2, lw * 0.9, labelH);
      const nameY = f.note ? base + 8 + (labelH - 8) * 0.38 : base + 8 + (labelH - 8) / 2;
      const flagW = story ? 42 : 38;
      svg += flagSvg(f.nation, lx + 18, nameY - (flagW * 2) / 6, flagW);
      svg += text(f.name, lx + 18 + flagW + 12, nameY, story ? 32 : 29, { face: 'semibold', middle: true, maxWidth: lw - flagW - 46 });
      if (f.note) svg += text(f.note, lx + 18 + flagW + 12, base + 8 + (labelH - 8) * 0.74, story ? 27 : 24, { face: 'medium', middle: true, fill: ICE, maxWidth: lw - flagW - 46 });
      if (p.badges && f.rank) {
        const r = story ? 34 : 30;
        svg += `<circle cx="${cx + colW / 2 - 40}" cy="${feet - skierH + r + 6}" r="${r}" fill="${ICE}"/>`;
        svg += text(String(f.rank), cx + colW / 2 - 40, feet - skierH + r + 6, r * 1.2, { face: 'title', middle: true, fill: NIGHT, anchor: 'middle' });
      }
      const png = await skierPng(p.podium ? f : { ...f, rank: undefined, pose: varyPoses(p.figures)[i].pose }, skierH);
      const meta = await sharp(png).metadata();
      composites.push({ input: png, left: Math.round(cx - (meta.width ?? 0) / 2), top: Math.round(feet - skierH + skierH * 0.04) });
    }
  }

  // The name: app icon + wordmark, small, centred at the very top of the safe area.
  const markSize = story ? 46 : 40;
  const mark = wordmarkPaths(markSize, 0, 0);
  const iconS = story ? 64 : 56;
  const totalW = iconS + 14 + mark.width;
  const mx = W / 2 - totalW / 2;
  const headY = top - (story ? 110 : 104);
  const mk = wordmarkPaths(markSize, mx + iconS + 14, headY + iconS / 2 + markSize * 0.36);
  void mark;
  svg += `<path fill="${ICE}" d="${mk.first}"/><path fill="${WHITE}" d="${mk.rest}"/>`;

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`;
  const round = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${iconS}" height="${iconS}"><circle cx="${iconS / 2}" cy="${iconS / 2}" r="${iconS / 2}"/></svg>`);
  const logo = await sharp(Buffer.from(logoSvg({ size: iconS }))).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
  return sharp(await scenePng(p.scene, H))
    .composite([{ input: Buffer.from(overlay) }, { input: logo, left: Math.round(mx), top: Math.round(headY) }, ...composites])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

// ---------- data ----------

type Athlete = { id: number; first_name: string; last_name: string; nation: string; price: number; active: boolean; gender: string };

const short = (a: Pick<Athlete, 'first_name' | 'last_name' | 'nation' | 'gender'>): KitAthlete => ({
  name: `${a.first_name.trim().charAt(0)}. ${a.last_name}`,
  nation: a.nation,
  gender: a.gender === 'F' ? 'F' : 'M',
});

type Member = { team_id: number; athlete_id: number; from_round: number; to_round: number | null };
type Score = { race_id: number; athlete_id: number; total: number };
type Result = { race_id: number; athlete_id: number; rank: number | null; status: string };
type Source = {
  rounds: KitRound[];
  races: KitRace[];
  athletes: Athlete[];
  members: Member[];
  scores(raceIds: number[]): Promise<Score[]>;
  podiums(raceIds: number[]): Promise<Result[]>;
  roundPoints(roundId: number): Promise<number[]>;
};

type Fixture = Omit<Source, 'scores' | 'podiums' | 'roundPoints'> & { scores: Score[]; results: Result[]; teamRounds: { round_id: number; points: number }[] };

function fixtureSource(file: string): Source {
  const f = JSON.parse(readFileSync(file, 'utf8')) as Fixture;
  return {
    rounds: f.rounds, races: f.races, athletes: f.athletes, members: f.members,
    scores: async (ids) => f.scores.filter((x) => ids.includes(x.race_id)),
    podiums: async (ids) => f.results.filter((x) => ids.includes(x.race_id) && x.status === 'OK' && (x.rank ?? 99) <= 3),
    roundPoints: async (id) => f.teamRounds.filter((x) => x.round_id === id).map((x) => x.points),
  };
}

async function dbSource(): Promise<Source> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
  const db = createClient<Database>(url, key, { auth: { persistSession: false } });
  const latest = must(await db.from('rounds').select('season').order('start_date', { ascending: false }).limit(1), 'season');
  const season = latest[0]?.season;
  if (!season) throw new Error('No rounds');
  const rounds = must(await db.from('rounds').select('id, number, start_date, end_date, lock_at').eq('season', season).order('number'), 'rounds') as KitRound[];
  const races = must(
    await db.from('races')
      .select('id, round_id, race_date, start_time, location, discipline, gender, status, is_world_champs, is_finals, sfondo, country')
      .in('round_id', rounds.map((r) => r.id)),
    'races',
  ) as KitRace[];
  const athletes = await readAll<Athlete>((f, t) => db.from('athletes').select('id, first_name, last_name, nation, price, active, gender').range(f, t), 'athletes');
  const teams = await readAll<{ id: number }>((f, t) => db.from('teams').select('id').eq('season', season).range(f, t), 'teams');
  const teamIds = new Set(teams.map((t) => t.id));
  const members = (await readAll<Member>(
    (f, t) => db.from('team_members').select('team_id, athlete_id, from_round, to_round').range(f, t), 'team_members',
  )).filter((m) => teamIds.has(m.team_id));
  return {
    rounds, races, athletes, members,
    scores: (ids) => readAll<Score>((f, t) => db.from('athlete_race_scores').select('race_id, athlete_id, total').in('race_id', ids).range(f, t), 'scores'),
    podiums: async (ids) => must(await db.from('race_results').select('race_id, athlete_id, rank, status').in('race_id', ids).lte('rank', 3).eq('status', 'OK'), 'results'),
    roundPoints: async (id) => (await readAll<{ points: number }>((f, t) => db.from('team_rounds').select('points').eq('round_id', id).range(f, t), 'team_rounds')).map((r) => r.points),
  };
}

async function load() {
  const src = FIXTURE ? fixtureSource(FIXTURE) : await dbSource();
  return { ...src, athletes: new Map(src.athletes.map((a) => [a.id, a])) };
}
type Data = Awaited<ReturnType<typeof load>>;

/** team id → athlete ids of the lineup in a round (by round number). */
function lineups(d: Data, roundNumber: number): Map<number, Set<number>> {
  const num = new Map(d.rounds.map((r) => [r.id, r.number]));
  const out = new Map<number, Set<number>>();
  for (const m of d.members) {
    const from = num.get(m.from_round);
    const to = m.to_round === null ? null : num.get(m.to_round);
    if (from === undefined || from > roundNumber || (to !== null && to !== undefined && to <= roundNumber)) continue;
    out.set(m.team_id, (out.get(m.team_id) ?? new Set()).add(m.athlete_id));
  }
  return out;
}

async function previewData(d: Data, round: KitRound, races: KitRace[]): Promise<PreviewData> {
  const locked = d.rounds.filter((r) => r.lock_at && Date.parse(r.lock_at) <= NOW.getTime() && r.number < round.number).at(-1);
  let picks: PreviewData['picks'] = [];
  let teams = 0;
  if (locked) {
    const ups = lineups(d, locked.number);
    teams = ups.size;
    const count = new Map<number, number>();
    for (const set of ups.values()) for (const a of set) count.set(a, (count.get(a) ?? 0) + 1);
    picks = [...count.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .flatMap(([id, n]) => {
        const a = d.athletes.get(id);
        return a && teams > 0 ? [{ ...short(a), share: n / teams }] : [];
      });
  }
  const doneRaces = d.races.filter((r) => r.status === 'completed').map((r) => r.id);
  const scores = doneRaces.length ? await d.scores(doneRaces) : [];
  const points = new Map<number, number>();
  for (const s of scores) points.set(s.athlete_id, (points.get(s.athlete_id) ?? 0) + s.total);
  const bargains = [...points.entries()]
    .flatMap(([id, p]) => {
      const a = d.athletes.get(id);
      return a && a.active && p > 0 && a.price <= 15 ? [{ ...short(a), price: a.price, points: p }] : [];
    })
    .sort((a, b) => b.points / b.price - a.points / a.price || a.price - b.price)
    .slice(0, 3);
  return { round, races, picks, bargains, teams };
}

async function resultsData(d: Data, date: string, round: KitRound, races: KitRace[], roundOver: boolean): Promise<ResultsData> {
  const ids = races.map((r) => r.id);
  const results = await d.podiums(ids);
  const scores = await d.scores(ids);
  const ups = lineups(d, round.number);
  const summaries: RaceSummary[] = races.map((race) => {
    const podium = results
      .filter((r) => r.race_id === race.id)
      .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
      .flatMap((r) => {
        const a = d.athletes.get(r.athlete_id);
        return a ? [short(a)] : [];
      });
    const topScorers = scores
      .filter((s) => s.race_id === race.id && s.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 3)
      .flatMap((s) => {
        const a = d.athletes.get(s.athlete_id);
        return a ? [{ ...short(a), points: s.total }] : [];
      });
    const winner = results.find((r) => r.race_id === race.id && r.rank === 1)?.athlete_id;
    let winnerShare: number | null = null;
    if (winner !== undefined && ups.size > 0) {
      let n = 0;
      for (const set of ups.values()) if (set.has(winner)) n++;
      winnerShare = n / ups.size;
    }
    return { race, podium, topScorers, winnerShare };
  });
  let roundStats: ResultsData['roundStats'] = null;
  if (roundOver) {
    const played = (await d.roundPoints(round.id)).filter((p) => p !== 0);
    if (played.length > 0) {
      roundStats = {
        teams: played.length,
        best: Math.max(...played),
        average: Math.round(played.reduce((s, p) => s + p, 0) / played.length),
      };
    }
  }
  return { date, round, races: summaries, roundStats };
}

// ---------- kits ----------

type Art = { blocks: Block[]; scene: string; figures: Figure[] };

/** The scene of a list of races: an Italian venue first (as in the app), else the first. */
function sceneOf(races: KitRace[]): string {
  const r = races.find((x) => x.country === 'ITA') ?? races[0];
  return r?.sfondo || 'normale';
}

const figure = (a: KitAthlete, extra: Partial<Figure> = {}): Figure => ({ gender: a.gender ?? 'M', nation: a.nation, name: a.name, ...extra });

function previewArt(p: PreviewData): Art {
  const worlds = p.races.some((r) => r.is_world_champs);
  const finals = p.races.some((r) => r.is_finals);
  const blocks: Block[] = [
    { type: 'kicker', text: `Giornata ${p.round.number} · ${dateRange(p.round.start_date, p.round.end_date)}` },
    { type: 'title', text: worlds ? 'Si va ai Mondiali!' : finals ? 'Le finali di Coppa' : 'Si torna in pista!' },
    { type: 'gap', size: 8 },
    ...raceLines(p.races).slice(0, 6).map((l): Block => ({ type: 'line', text: l })),
    { type: 'gap', size: 14 },
    { type: 'pill', text: `Formazione entro ${p.round.lock_at ? lockText(p.round.lock_at) : longDay(p.round.start_date)}` },
  ];
  if (p.picks.length) blocks.push({ type: 'line', soft: true, text: 'I più scelti dalle squadre:' });
  const figures = p.picks.slice(0, 3).map((a) => figure(a, { note: `${percent(a.share)} delle squadre` }));
  return { blocks, scene: sceneOf(p.races), figures };
}

function resultsArt(r: ResultsData): Art {
  // The podium drawn is the one of the Italian race of the day, or the first.
  const main = r.races.find((s) => s.race.country === 'ITA') ?? r.races[0];
  const blocks: Block[] = [
    { type: 'kicker', text: `Giornata ${r.round.number} · ${longDay(r.date)}` },
    { type: 'title', text: "Com'è andata" },
  ];
  const ordered = [main, ...r.races.filter((s) => s !== main)].slice(0, 3);
  for (const s of ordered) {
    blocks.push({ type: 'heading', text: `${raceName(s.race)} · ${s.race.location}` });
    if (s !== main) s.podium.forEach((a, i) => blocks.push({ type: 'line', text: `${i + 1}. ${a.name} (${a.nation})` }));
    if (s.topScorers[0]) blocks.push({ type: 'line', soft: true, text: `Top FantaValanga: ${s.topScorers[0].name}, ${s.topScorers[0].points} punti` });
    if (s.winnerShare !== null) blocks.push({ type: 'line', soft: true, text: winnerShareText(s.winnerShare) });
  }
  if (r.roundStats) {
    blocks.push({ type: 'gap', size: 10 });
    blocks.push({ type: 'pill', text: `Record di giornata: ${r.roundStats.best} punti` });
  }
  const figures = main.podium.slice(0, 3).map((a, i) => figure(a, { rank: i + 1, note: i === 0 ? 'Vince' : `${i + 1}° posto` }));
  return { blocks, scene: main.race.sfondo || 'normale', figures };
}

function markdown(kit: Kit, t: KitTexts): string {
  return [
    `# ${t.title}`,
    '',
    `Preparato in automatico il ${new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', dateStyle: 'long', timeStyle: 'short' }).format(NOW)}. Controlla i dati prima di pubblicare.`,
    '',
    `**Quando pubblicare:** ${t.when}`,
    '',
    '**Immagini:** `post.png` (post Instagram e Facebook), `storia.png` (storie, stato WhatsApp, copertina Reels).',
    '',
    '## Instagram',
    '',
    '```',
    t.instagram,
    '```',
    '',
    '## Facebook',
    '',
    '```',
    t.facebook,
    '```',
    '',
    '## WhatsApp (canale o gruppi)',
    '',
    '```',
    t.whatsapp,
    '```',
    '',
    '## Testo alternativo dell\'immagine',
    '',
    t.alt,
    '',
    kit.kind === 'anteprima' ? '## Idea per la storia\n\nSondaggio «Chi vince la prima gara?» con due nomi tra i più scelti, poi il link a fantavalanga.com.' : '## Idea per la storia\n\nDomanda «Quanti punti hai fatto?» con il box delle risposte, poi ricondividi le risposte migliori.',
    '',
  ].join('\n');
}

async function writeKit(kit: Kit, d: Data) {
  let art: Art, texts: KitTexts;
  if (kit.kind === 'anteprima') {
    const p = await previewData(d, kit.round, kit.races);
    art = previewArt(p);
    texts = previewTexts(p);
  } else {
    const r = await resultsData(d, kit.date, kit.round, kit.races, kit.roundOver);
    if (r.races.every((s) => s.podium.length === 0)) {
      console.log(`${kit.id}: no podium yet, skipped`);
      return;
    }
    art = resultsArt(r);
    texts = resultsTexts(r);
  }
  const dir = join(OUT, kit.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'post.png'), await picture(art.blocks, art.scene, art.figures, 1350));
  writeFileSync(join(dir, 'storia.png'), await picture(art.blocks, art.scene, art.figures, 1920));
  writeFileSync(join(dir, 'testi.md'), markdown(kit, texts));
  console.log(`${kit.id}: written to ${dir}`);
}

/**
 * --samples <file.json>: draws pictures from ready blocks, to show Luca new kinds of post
 * before they are automated. Each item: { file, scene, height, blocks, figures }.
 */
async function samples(file: string) {
  const items = JSON.parse(readFileSync(file, 'utf8')) as { file: string; scene: string; height: number; blocks: Block[]; figures: Figure[] }[];
  mkdirSync(OUT, { recursive: true });
  for (const it of items) {
    writeFileSync(join(OUT, it.file), await picture(it.blocks, it.scene, it.figures, it.height));
    console.log(`${it.file}: written`);
  }
}


// ---------- broadcast layout (design B, 26/12/2026) ----------
// Like a TV results graphic or the app's cards: date and title at the top, a glass card
// with aligned rows, the athletes as a band with flags and big numbers, logo and link at
// the foot. Stories keep 250 px free at the top and bottom (Instagram covers them).

type Row = { left: string; main: string; right?: string; marker?: 'F' | 'M' };
type BandItem = { gender: 'M' | 'F'; nation: string; name: string; big: string; small?: string; rank?: number; pose?: Figure['pose'] };
type Broadcast = {
  file: string; scene: string; height: number;
  date: string; title: string; subtitle?: string;
  rows?: Row[]; pill?: string; stats?: { label: string; value: string; name?: string }[];
  bandTitle?: string; band?: BandItem[];
  /** Results: the athletes stand on a podium (1 in the middle), numbers on the blocks. */
  podium?: boolean;
};

const PINK = '#F4A6C6', BLUE = '#6FA8FF';
const M = 72; // outer margin

async function broadcast(b: Broadcast): Promise<Buffer> {
  const H = b.height;
  const story = H > 1500;
  const top = story ? 250 : 64;
  const bottom = H - (story ? 250 : 56);
  let svg = '';
  // Legibility: dark veil behind the head and the foot.
  svg += `<defs><linearGradient id="vt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NIGHT}" stop-opacity="0.92"/><stop offset="0.55" stop-color="${NIGHT}" stop-opacity="0.6"/><stop offset="1" stop-color="${NIGHT}" stop-opacity="0"/></linearGradient>`;
  svg += `<linearGradient id="vb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NIGHT}" stop-opacity="0"/><stop offset="1" stop-color="${NIGHT}" stop-opacity="0.92"/></linearGradient></defs>`;
  svg += `<rect width="${W}" height="${top + 560}" fill="url(#vt)"/>`;
  svg += `<rect y="${H * 0.45}" width="${W}" height="${H * 0.55}" fill="url(#vb)"/>`;
  svg += `<defs>${SOFT_FILTER}</defs>`;

  // Head: date chip and title.
  let y = top;
  svg += text(b.date.toUpperCase(), M, y + 28, 32, { face: 'semibold', fill: ICE, middle: true });
  y += 56 + 10;
  const titleSize = story ? 96 : 84;
  svg += text(b.title, M, y + titleSize * 0.8, titleSize, { face: 'title', maxWidth: W - 2 * M });
  y += titleSize + 6;
  if (b.subtitle) {
    svg += text(b.subtitle, M, y + 34, 36, { face: 'medium', fill: ICE, maxWidth: W - 2 * M });
    y += 56;
  }
  y += 22;

  // Foot: logo + name on the left, link on the right.
  const footH = 84, footY = bottom - footH;
  const mark = wordmarkPaths(34, M + 78, footY + footH / 2 + 12);
  svg += `<path fill="${ICE}" d="${mark.first}"/><path fill="${WHITE}" d="${mark.rest}"/>`;
  const linkW = 540;
  svg += `<rect x="${W - M - linkW}" y="${footY}" width="${linkW}" height="${footH}" rx="${footH / 2}" fill="${ICE}"/>`;
  svg += text(`Gioca gratis su ${SITE}`, W - M - linkW / 2, footY + footH / 2, 34, { face: 'semibold', fill: NIGHT, middle: true, anchor: 'middle', maxWidth: linkW - 40 });

  // Card first, at its natural size; the athletes then take all the room left above the foot.
  const composites: sharp.OverlayOptions[] = [];
  const band = b.band ?? [];
  const labelH = b.podium ? (story ? 100 : 84) : band.some((x) => x.small) ? (story ? 180 : 164) : (story ? 134 : 116);
  const bandBottom = footY - 30;
  const rows = b.rows ?? [];
  const stats = b.stats ?? [];
  const rowH0 = story ? 96 : 66;
  const pillH = b.pill ? 70 : 0;
  const statH = stats.length ? (stats.some((st) => st.name) ? 168 : 128) : 0;
  const need = rows.length * rowH0 + pillH + statH + 40;
  const minBand = band.length ? labelH + 200 + (b.bandTitle ? 52 : 0) : 0;
  const k = Math.min(1, (bandBottom - minBand - 28 - y) / Math.max(need, 1));
  const rowH = rowH0 * k;
  const cardBottom = rows.length || b.pill || stats.length ? y + need * k : y;
  const blockMax = b.podium ? 110 : 0;
  const room = bandBottom - cardBottom - 28 - labelH - (b.bandTitle ? 52 : 0) - blockMax;
  const skierH = band.length ? Math.round(Math.max(180, Math.min(story ? 460 : 340, room))) : 0;
  const bandTop = band.length ? bandBottom - labelH - skierH - blockMax - (b.bandTitle ? 52 : 0) : bandBottom;

  if (rows.length || b.pill || stats.length) {
    const cardH = rows.length * rowH + (pillH + statH) * k + 40 * k;
    svg += `<rect x="${M - 20}" y="${y}" width="${W - 2 * M + 40}" height="${cardH}" rx="36" fill="${GLASS}" stroke="${GLASS_EDGE}" stroke-width="2"/>`;
    let ry = y + 20 * k;
    const fs = (story ? 40 : 34) * Math.max(k, 0.8);
    const leftW = Math.max(150, ...rows.map((r) => measure(r.left.toUpperCase(), fs * 0.82, 'semibold'))) + 36;
    rows.forEach((r, i) => {
      const cy = ry + rowH / 2;
      if (i > 0) svg += `<rect x="${M + 8}" y="${ry}" width="${W - 2 * M - 16}" height="2" fill="rgba(255,255,255,0.14)"/>`;
      svg += text(r.left.toUpperCase(), M + 12, cy, fs * 0.82, { face: 'semibold', fill: ICE, middle: true, maxWidth: 200 });
      let x = M + 12 + (rows.every((r) => !r.left) ? 0 : leftW);
      if (r.marker) {
        svg += `<circle cx="${x + 18}" cy="${cy}" r="18" fill="${r.marker === 'F' ? PINK : BLUE}"/>`;
        svg += text(r.marker === 'F' ? 'D' : 'U', x + 18, cy, 20, { face: 'semibold', fill: NIGHT, middle: true, anchor: 'middle' });
        x += 52;
      }
      const rightW = r.right ? measure(r.right, fs, 'medium') + 16 : 0;
      svg += text(r.main, x, cy, fs, { face: 'medium', middle: true, maxWidth: W - M - 12 - x - rightW });
      if (r.right) svg += text(r.right, W - M - 12, cy, fs, { face: 'regular', fill: SOFT, middle: true, anchor: 'end' });
      ry += rowH;
    });
    if (stats.length) {
      const sw = (W - 2 * M) / stats.length;
      stats.forEach((st, i) => {
        const cx = M + sw * i + sw / 2;
        svg += text(st.value, cx, ry + 62 * k, 66 * k, { face: 'title', fill: WHITE, anchor: 'middle', maxWidth: sw - 20 });
        let ly = ry + 106 * k;
        if (st.name) svg += text(st.name, cx, ly, 32 * k, { face: 'semibold', fill: WHITE, anchor: 'middle', maxWidth: sw - 20 });
        // Labels share one baseline, whether or not a name sits above them.
        if (stats.some((x) => x.name)) ly += 40 * k;
        svg += text(st.label, cx, ly, 27 * k, { face: 'medium', fill: ICE, anchor: 'middle', maxWidth: sw - 20 });
      });
      ry += statH * k;
    }
    if (b.pill) {
      // The key line: plain bold white, on the rows' margin (the ice pill is only the link).
      const ph = 60 * k;
      if (rows.length || stats.length) svg += `<rect x="${M + 8}" y="${ry}" width="${W - 2 * M - 16}" height="2" fill="rgba(255,255,255,0.14)"/>`;
      svg += text(b.pill, M + 12, ry + 6 + ph / 2, 33 * Math.max(k, 0.85), { face: 'semibold', fill: WHITE, middle: true, maxWidth: W - 2 * M - 24 });
    }
  }

  if (band.length) {
    let by = bandTop;
    if (b.bandTitle) {
      svg += softShadow(M + 90, by + 22, 300, 70);
      svg += text(b.bandTitle.toUpperCase(), M, by + 22, 26, { face: 'semibold', fill: WHITE, middle: true });
      by += 52;
    }
    const n = Math.min(band.length, 3);
    const gap = 20;
    const colW = (W - 2 * M - gap * (n - 1)) / n;
    const order = b.podium && n === 3 ? [1, 0, 2] : [0, 1, 2];
    const steps = [1, 0.72, 0.52];
    for (let i = 0; i < n; i++) {
      const it = band[i];
      const x0 = M + order[i] * (colW + gap);
      const cx = x0 + colW / 2;
      const block = b.podium ? Math.round(blockMax * steps[i]) : 0;
      const feet = by + skierH + blockMax - block;
      if (b.podium) {
        svg += `<rect x="${x0 + 10}" y="${feet}" width="${colW - 20}" height="${block + 12}" rx="16" fill="${i === 0 ? ICE : 'rgba(255,255,255,0.88)'}"/>`;
        svg += text(it.big, cx, feet + block / 2 + 2, Math.min(70, Math.max(44, block * 0.72)), { face: 'title', middle: true, fill: NIGHT, anchor: 'middle' });
      }
      const png = await skierPng({ gender: it.gender, nation: it.nation, name: it.name, rank: it.rank, pose: b.podium ? undefined : varyPoses(band)[i].pose }, Math.round(skierH * 0.96));
      const meta = await sharp(png).metadata();
      composites.push({ input: png, left: Math.round(cx - (meta.width ?? 0) / 2), top: Math.round(feet - (meta.height ?? 0) + 6) });
      // Label, centred: the big number (a badge for a rank), then flag + name, then the note.
      const ly = by + skierH + blockMax + (b.podium ? 12 : 0);
      svg += softShadow(cx, ly + labelH / 2, colW * 0.95, labelH * 0.95);
      const bigY = ly + 40;
      if (b.podium) {
        // The number is on the block: the label holds only flag and name.
      } else if (it.rank !== undefined) {
        svg += text(it.big, cx, bigY, 56, { face: 'title', fill: ICE, middle: true, anchor: 'middle' });
      } else {
        svg += text(it.big, cx, bigY, 58, { face: 'title', fill: ICE, middle: true, anchor: 'middle' });
      }
      const ns = story ? 30 : 27;
      const nameMax = colW - 24 - 46;
      const nw = Math.min(measure(it.name, ns, 'semibold'), nameMax);
      const nx = cx - (nw + 46) / 2;
      const nameY = b.podium ? ly + labelH / 2 - (it.small ? 18 : 0) : ly + 100;
      svg += flagSvg(it.nation, nx, nameY - 12, 36);
      svg += text(it.name, nx + 46, nameY, ns, { face: 'semibold', middle: true, maxWidth: nameMax });
      if (it.small) svg += text(it.small, cx, nameY + 40, 23, { face: 'medium', fill: ICE, middle: true, anchor: 'middle', maxWidth: colW - 24 });
    }
  }

  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`;
  const round = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="32"/></svg>');
  const logo = await sharp(Buffer.from(logoSvg({ size: 64 }))).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
  return sharp(await scenePng(b.scene, H))
    .composite([{ input: Buffer.from(overlay) }, ...composites, { input: logo, left: M, top: Math.round(footY + (footH - 64) / 2) }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function broadcastSamples(file: string) {
  const items = JSON.parse(readFileSync(file, 'utf8')) as Broadcast[];
  mkdirSync(OUT, { recursive: true });
  for (const it of items) {
    writeFileSync(join(OUT, it.file), await broadcast(it));
    console.log(`${it.file}: written`);
  }
}

/** --final <json>: posts in the broadcast layout, stories ("poster": true) in the poster layout. */
async function finalSamples(file: string) {
  const items = JSON.parse(readFileSync(file, 'utf8')) as ((Broadcast & { poster?: false }) | (Poster & { file: string; poster: true }))[];
  mkdirSync(OUT, { recursive: true });
  for (const it of items) {
    writeFileSync(join(OUT, it.file), it.poster ? await poster(it) : await broadcast(it));
    console.log(`${it.file}: written`);
  }
}

async function main() {
  if (arg('final')) return finalSamples(arg('final')!);
  if (arg('broadcast')) return broadcastSamples(arg('broadcast')!);
  if (arg('samples')) return samples(arg('samples')!);
  const d = await load();
  const done = new Set(existsSync(OUT) ? readdirSync(OUT) : []);
  let kits: Kit[];
  if (FORCE_ROUND !== undefined) {
    const round = d.rounds.find((r) => r.number === FORCE_ROUND);
    if (!round) throw new Error(`No round ${FORCE_ROUND}`);
    const races = d.races.filter((r) => r.round_id === round.id && r.status !== 'cancelled').sort((a, b) => a.race_date.localeCompare(b.race_date) || a.id - b.id);
    kits = [{ kind: 'anteprima', id: previewId(round), round, races }];
  } else if (FORCE_DATE) {
    const races = d.races.filter((r) => r.race_date === FORCE_DATE && r.status === 'completed').sort((a, b) => a.id - b.id);
    const round = d.rounds.find((r) => r.id === races[0]?.round_id);
    if (!round) throw new Error(`No completed race on ${FORCE_DATE}`);
    const rest = d.races.filter((r) => r.round_id === round.id && r.status !== 'cancelled');
    const roundOver = rest.every((r) => r.status === 'completed') && !rest.some((r) => r.race_date > FORCE_DATE);
    kits = [{ kind: 'risultati', id: resultsId(FORCE_DATE), date: FORCE_DATE, round, races, roundOver }];
  } else {
    kits = dueKits(NOW, d.rounds, d.races, done);
  }
  if (kits.length === 0) console.log('No kit due now.');
  for (const kit of kits) await writeKit(kit, d);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

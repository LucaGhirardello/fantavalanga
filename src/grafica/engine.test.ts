import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { sk } from './engine';

// The engine is copied from the prototypes page: the still skiers in
// assets/grafica/sciatore (made by that page) must come out the same.
const DIR = join(__dirname, '../../assets/grafica/sciatore');
const body = (svg: string) => svg.slice(svg.indexOf('</defs>') + 7, svg.lastIndexOf('</svg>')).replace(/\s+/g, '');

describe('drawing engine', () => {
  it('draws every nation, man and woman, with and without the C, as the reference files', () => {
    const files = readdirSync(join(DIR, 'nazioni'));
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) {
      const [n, g, c] = f.replace('.svg', '').split('-');
      const mine = sk({ pose: 'stand', n, f: g === 'donna' ? 1 : 0, cap: c ? 1 : 0 }).replace(/\s+/g, '');
      expect(body(readFileSync(join(DIR, 'nazioni', f), 'utf8')).includes(mine), f).toBe(true);
    }
  });
  it('draws every pose and the neutral skiers', () => {
    for (const f of readdirSync(join(DIR, 'pose'))) {
      const mine = sk({ pose: f.replace('.svg', ''), n: 'ita' }).replace(/\s+/g, '');
      expect(body(readFileSync(join(DIR, 'pose', f), 'utf8')).includes(mine), f).toBe(true);
    }
    expect(body(readFileSync(join(DIR, 'uomo.svg'), 'utf8')).includes(sk({ pose: 'stand' }).replace(/\s+/g, ''))).toBe(true);
    expect(body(readFileSync(join(DIR, 'donna.svg'), 'utf8')).includes(sk({ pose: 'stand', f: 1 }).replace(/\s+/g, ''))).toBe(true);
  });
});

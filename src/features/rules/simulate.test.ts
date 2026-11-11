import { describe, expect, it } from 'vitest';

import { simulate, type SimInput } from './simulate';

const base: SimInput = {
  discipline: 'GS',
  status: 'OK',
  rank: 1,
  bib: 5,
  run1Rank: 1,
  bestRun2: false,
  gapSeconds: 0.5,
  italianAtHome: false,
  firstPoints: false,
  finals: false,
  jury: [],
  captain: false,
};

describe('simulate', () => {
  it('scores a plain win', () => {
    expect(simulate(base).total).toBe(100);
  });

  it('adds surprise, dominator and the captain', () => {
    const r = simulate({ ...base, bib: 35, gapSeconds: 1.2, captain: true });
    expect(r.items.map((i) => i.code)).toEqual(['BASE', 'SURPRISE_WIN', 'DOMINATOR']);
    expect(r.race).toBe(140);
    expect(r.total).toBe(280);
  });

  it('gives a comeback and the jury bonus only to finishers', () => {
    expect(simulate({ ...base, rank: 8, run1Rank: 22, jury: [{ code: 'SAMBA', points: 10 }] }).race).toBe(32 + 10 + 10);
    expect(simulate({ ...base, status: 'DNF', jury: [{ code: 'SAMBA', points: 10 }] }).race).toBe(-10);
  });

  it('pays the home hero', () => {
    expect(simulate({ ...base, rank: 3, italianAtHome: true, gapSeconds: null }).race).toBe(60 + 10);
  });
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { parseCupStandings } from './parse';

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

describe('parseCupStandings', () => {
  const women = parseCupStandings(fixture('wc-standings-w.html'));

  it('reads every athlete with points, the leader first', () => {
    expect(women).toHaveLength(50);
    expect(women[0]).toEqual({
      competitorId: '269077',
      lastName: 'COLTURI',
      firstName: 'Lara',
      nation: 'ALB',
      standings: { ALL: { rank: 1, points: 260 }, SL: { rank: 1, points: 180 }, GS: { rank: 2, points: 80 } },
    });
    expect(women[1].lastName).toBe('AICHER');
  });

  it('leaves out the disciplines without points', () => {
    const pazzaglia = women.find((r) => r.lastName === 'PAZZAGLIA')!;
    expect(pazzaglia.standings).toEqual({ ALL: { rank: 50, points: 2 }, GS: { rank: 29, points: 2 } });
  });

  it('keeps the overall order', () => {
    const ranks = women.map((r) => r.standings.ALL!.rank);
    expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
  });

  it('reads the men too', () => {
    const men = parseCupStandings(fixture('wc-standings-m-gs.html'));
    const odermatt = men.find((r) => r.lastName === 'ODERMATT')!;
    expect(odermatt.firstName).toBe('Marco');
    expect(odermatt.nation).toBe('SUI');
    expect(odermatt.standings.GS?.rank).toBeGreaterThan(0);
  });
});

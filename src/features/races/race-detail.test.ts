import { describe, expect, it } from 'vitest';

import { currentRoundIndex, raceRows } from './race-detail';

describe('raceRows', () => {
  it('orders the results and adds the points, without the placing item', () => {
    const rows = raceRows(
      [
        { athlete_id: 2, name: 'B', nation: 'ITA', bib: 7, rank: null, status: 'DNF', injury_dnf: false },
        { athlete_id: 1, name: 'A', nation: 'SUI', bib: 3, rank: 1, status: 'OK', injury_dnf: false },
        { athlete_id: 3, name: 'C', nation: 'AUT', bib: 9, rank: 2, status: 'OK', injury_dnf: false },
      ],
      [
        { athlete_id: 1, total: 110, breakdown: [{ code: 'BASE', points: 100 }, { code: 'DOMINATOR', points: 10 }] },
        { athlete_id: 2, total: -10, breakdown: [{ code: 'DNF', points: -10 }] },
      ],
    );
    expect(rows.map((r) => [r.athlete_id, r.total, r.items.map((i) => i.code)])).toEqual([
      [1, 110, ['DOMINATOR']],
      [3, null, []],
      [2, -10, ['DNF']],
    ]);
  });
});

describe('currentRoundIndex', () => {
  const rounds = [
    { id: 1, number: 1, start_date: '2026-10-19', end_date: '2026-10-25' },
    { id: 2, number: 2, start_date: '2026-11-09', end_date: '2026-11-15' },
  ];
  it('picks the first round not finished, or the last one', () => {
    expect(currentRoundIndex(rounds, '2026-11-04')).toBe(1);
    expect(currentRoundIndex(rounds, '2026-10-25')).toBe(0);
    expect(currentRoundIndex(rounds, '2027-04-01')).toBe(1);
  });
});

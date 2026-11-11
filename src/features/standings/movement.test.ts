import { describe, expect, it } from 'vitest';

import { rankChanges } from './movement';

describe('rankChanges', () => {
  it('compares with the standings before the last round', () => {
    const rows = [
      { team_id: 1, points: 300, last_round_points: 150, rank: 1 }, // was 150 → 3rd
      { team_id: 2, points: 250, last_round_points: 20, rank: 2 }, // was 230 → 1st
      { team_id: 3, points: 200, last_round_points: 0, rank: 3 }, // was 200 → 2nd
    ];
    const c = rankChanges(rows);
    expect(c.get(1)).toBe(2);
    expect(c.get(2)).toBe(-1);
    expect(c.get(3)).toBe(-1);
  });

  it('shows no change before any round has points', () => {
    const c = rankChanges([
      { team_id: 1, points: 0, last_round_points: 0, rank: 1 },
      { team_id: 2, points: 0, last_round_points: 0, rank: 1 },
    ]);
    expect([...c.values()]).toEqual([0, 0]);
  });
});

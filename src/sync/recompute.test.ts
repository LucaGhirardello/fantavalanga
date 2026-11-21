import { describe, expect, it } from 'vitest';

import { changedTeamRounds, diffAthleteScores, readAll } from './recompute';

describe('readAll', () => {
  it('reads every page until a short one', async () => {
    const table = Array.from({ length: 2500 }, (_, i) => i);
    const calls: [number, number][] = [];
    const rows = await readAll(async (from, to) => {
      calls.push([from, to]);
      return { data: table.slice(from, to + 1), error: null };
    }, 'read');
    expect(rows).toEqual(table);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('names what failed', async () => {
    await expect(readAll(async () => ({ data: null, error: { message: 'boom' } }), 'read results')).rejects.toThrow(
      'read results: boom',
    );
  });
});

describe('only what changed is written (L5)', () => {
  it('team rounds: new, different points or captain', () => {
    const saved = [
      { team_id: 1, round_id: 10, captain_id: 5, points: 100 },
      { team_id: 2, round_id: 10, captain_id: 6, points: 80 },
      { team_id: 3, round_id: 10, captain_id: 7, points: 50 },
    ];
    const computed = [
      { team_id: 1, round_id: 10, captain_id: 5, vice_id: null, points: 100 },
      { team_id: 2, round_id: 10, captain_id: 6, vice_id: null, points: 95 },
      { team_id: 3, round_id: 10, captain_id: 8, vice_id: null, points: 50 },
      { team_id: 4, round_id: 10, captain_id: null, vice_id: null, points: 0 },
    ];
    expect(changedTeamRounds(computed, saved).map((r) => r.team_id)).toEqual([2, 3, 4]);
  });

  it('athlete scores: write the new and changed ones, remove the ones gone', () => {
    const row = (race_id: number, athlete_id: number, total: number) => ({
      race_id,
      athlete_id,
      base: total,
      bonus: 0,
      malus: 0,
      total,
      breakdown: [{ code: 'BASE', points: total }],
    });
    const saved = [row(1, 1, 100), row(1, 2, 80), row(1, 3, 60)];
    const computed = [row(1, 1, 100), row(1, 2, 90), row(1, 4, 45)];
    const diff = diffAthleteScores(computed, saved);
    expect(diff.write.map((r) => r.athlete_id)).toEqual([2, 4]);
    expect(diff.remove.map((r) => r.athlete_id)).toEqual([3]);
  });
});

import { describe, expect, it } from 'vitest';

import { liveSummary } from './live';

describe('liveSummary', () => {
  const results = [
    { race_id: 3, athlete_id: 4, rank: 1, status: 'OK', total: 100 },
    { race_id: 3, athlete_id: 5, rank: 3, status: 'OK', total: 60 },
    { race_id: 3, athlete_id: 6, rank: null, status: 'DNF', total: -10 },
    { race_id: 3, athlete_id: 99, rank: 2, status: 'OK', total: 80 },
  ];
  it('adds my points, the captain doubled, others ignored', () => {
    expect(liveSummary(results, [4, 5, 6], 4).points).toBe(250);
    expect(liveSummary(results, [4, 5, 6], null).points).toBe(150);
  });
  it('finds my winners and the races to celebrate', () => {
    const s = liveSummary(results, [4, 5, 6], 4);
    expect(s.winners).toEqual([{ raceId: 3, athleteId: 4, points: 100, captain: true }]);
    expect(s.celebrate).toEqual([3]);
  });
  it('points not computed yet count as zero, and nobody "wins" without points yet', () => {
    expect(liveSummary([{ race_id: 3, athlete_id: 4, rank: 5, status: 'OK', total: null }], [4], 4)).toEqual({ points: 0, winners: [], celebrate: [] });
    expect(liveSummary([{ race_id: 3, athlete_id: 4, rank: 1, status: 'OK', total: null }], [4], 4).winners).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';

import { monthLabel, playedMonths, playedRounds } from './periods';

const rounds = [
  { id: 2, number: 2, end_date: '2026-11-15' },
  { id: 1, number: 1, end_date: '2026-10-25' },
  { id: 5, number: 5, end_date: '2026-12-06' },
  { id: 6, number: 6, end_date: '2026-12-13' },
];

describe('periods', () => {
  it('keeps rounds with a completed race, in order', () => {
    const races = [
      { round_id: 1, status: 'completed' },
      { round_id: 2, status: 'completed' },
      { round_id: 2, status: 'scheduled' },
      { round_id: 5, status: 'completed' },
      { round_id: 6, status: 'cancelled' },
    ];
    expect(playedRounds(rounds, races).map((r) => r.number)).toEqual([1, 2, 5]);
  });
  it('groups rounds by the month of their Sunday', () => {
    // Round 5: Monday 30 November – Sunday 6 December counts in December.
    expect(playedMonths(rounds.slice(0, 3))).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(monthLabel('2026-12')).toBe('dicembre 2026');
  });
});

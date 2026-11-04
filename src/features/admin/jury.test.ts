import { describe, expect, it } from 'vitest';

import { isUrl, juryCandidates, juryWarnings, recentRaces } from './jury';

const results = [
  { athlete_id: 1, name: 'Marco Odermatt', rank: 1, status: 'OK' },
  { athlete_id: 2, name: 'Giovanni Franzoni', rank: null, status: 'DNF' },
];
const athletes = [
  { id: 1, first_name: 'Marco', last_name: 'Odermatt', nation: 'SUI' },
  { id: 3, first_name: 'Dominik', last_name: 'Paris', nation: 'ITA' },
  { id: 4, first_name: 'Mattia', last_name: 'Casse', nation: 'ITA' },
];

describe('juryCandidates', () => {
  it('shows the results in order, without searching', () => {
    expect(juryCandidates(results, athletes, '')).toEqual([
      { athleteId: 1, name: 'Marco Odermatt', result: '1' },
      { athleteId: 2, name: 'Giovanni Franzoni', result: 'DNF' },
    ]);
  });
  it('searches results and the price list (no duplicates)', () => {
    expect(juryCandidates(results, athletes, 'ma').map((c) => c.athleteId)).toEqual([1, 4]);
    expect(juryCandidates([], athletes, 'paris')).toEqual([{ athleteId: 3, name: 'Dominik Paris', result: '' }]);
    expect(juryCandidates([], athletes, '')).toEqual([]);
  });
});

describe('juryWarnings', () => {
  it('warns when the bonus may be worth less or nothing', () => {
    expect(juryWarnings({ status: 'OK' }, 0, 15)).toEqual([]);
    expect(juryWarnings({ status: 'OK' }, 10, 10)).toEqual(['over_cap']);
    expect(juryWarnings({ status: 'DNF' }, 0, 5)).toEqual(['not_finished']);
    expect(juryWarnings(undefined, 0, 5)).toEqual(['no_result_yet']);
  });
});

describe('isUrl and recentRaces', () => {
  it('recognises links', () => {
    expect(isUrl('https://www.instagram.com/p/abc')).toBe(true);
    expect(isUrl('visto in TV')).toBe(false);
  });
  it('keeps the last week up to tomorrow, newest first', () => {
    const races = [
      { id: 1, race_date: '2026-10-25', status: 'completed' },
      { id: 2, race_date: '2026-11-14', status: 'scheduled' },
      { id: 3, race_date: '2026-11-15', status: 'scheduled' },
      { id: 4, race_date: '2026-11-16', status: 'scheduled' },
      { id: 5, race_date: '2026-11-15', status: 'cancelled' },
    ];
    expect(recentRaces(races, '2026-11-15').map((r) => r.id)).toEqual([4, 3, 2]);
  });
});

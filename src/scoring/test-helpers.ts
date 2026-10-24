import type { Race, RaceResult } from './types';

export function makeRace(overrides: Partial<Race> = {}): Race {
  return {
    id: 'race',
    discipline: 'DH',
    country: 'AUT',
    isFinals: false,
    status: 'completed',
    ...overrides,
  };
}

/** A finisher result; pass status/rank overrides for other outcomes. */
export function makeResult(athleteId: string, overrides: Partial<RaceResult> = {}): RaceResult {
  return {
    athleteId,
    nation: 'AUT',
    bib: 10,
    rank: null,
    status: 'OK',
    run1Rank: null,
    run2Rank: null,
    gapToWinnerMs: null,
    injuryDnf: false,
    careerFirstPoints: false,
    ...overrides,
  };
}

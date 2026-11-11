// "Prova i punti" (SPEC 5b, E3): one made-up result scored step by step with the
// same scoring module the app uses for real races.

import { CAPTAIN_MULTIPLIER, scoreRace, type Discipline, type ResultStatus, type ScoreItem } from '@/scoring';

export interface SimInput {
  discipline: Discipline;
  status: ResultStatus;
  /** Final position when the athlete finished. */
  rank: number;
  bib: number;
  /** SL and GS: position after the first run. */
  run1Rank: number | null;
  /** SL and GS: best time of the second run. */
  bestRun2: boolean;
  /** Seconds: lead over the second for a winner, gap to the winner for a second place. */
  gapSeconds: number | null;
  italianAtHome: boolean;
  firstPoints: boolean;
  finals: boolean;
  jury: { code: string; points: number }[];
  captain: boolean;
}

export interface SimResult {
  items: ScoreItem[];
  /** Points of the race, before the captain. */
  race: number;
  /** With the captain ×2 when chosen. */
  total: number;
}

export function simulate(input: SimInput): SimResult {
  const finished = input.status === 'OK';
  const rank = finished ? Math.max(1, Math.min(99, Math.round(input.rank))) : null;
  const twoRuns = input.discipline === 'SL' || input.discipline === 'GS';
  const gapMs = input.gapSeconds === null ? null : Math.round(input.gapSeconds * 1000);
  const me = {
    athleteId: 'me',
    nation: input.italianAtHome ? 'ITA' : 'SUI',
    bib: input.bib,
    rank,
    status: input.status,
    run1Rank: twoRuns && finished ? input.run1Rank : null,
    run2Rank: twoRuns && finished ? (input.bestRun2 ? 1 : 2) : null,
    gapToWinnerMs: rank === 1 ? 0 : rank === 2 ? gapMs : null,
    injuryDnf: false,
    careerFirstPoints: input.firstPoints,
  };
  // Someone else on the other step of the podium, for the lead of the winner.
  const other = {
    ...me,
    athleteId: 'other',
    nation: 'AUT',
    bib: 1,
    rank: rank === 1 ? 2 : 1,
    status: 'OK' as const,
    run1Rank: null,
    run2Rank: null,
    gapToWinnerMs: rank === 1 ? gapMs : 0,
    careerFirstPoints: false,
  };
  const [score] = scoreRace(
    { id: 'sim', discipline: input.discipline, country: input.italianAtHome ? 'ITA' : 'SUI', isFinals: input.finals, status: 'completed' },
    [me, other],
    input.jury.map((j) => ({ athleteId: 'me', code: j.code, points: j.points })),
  );
  return {
    items: score.breakdown,
    race: score.total,
    total: input.captain ? score.total * CAPTAIN_MULTIPLIER : score.total,
  };
}

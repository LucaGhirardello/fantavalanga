// Public view of a race: results joined with the points each athlete made.

import type { ScoreItem } from '@/scoring';

import { byResult } from '../admin/race-label';

export interface DetailResult {
  athlete_id: number;
  name: string;
  nation: string;
  bib: number | null;
  rank: number | null;
  status: string;
  injury_dnf: boolean;
}

export interface DetailScore {
  athlete_id: number;
  total: number;
  breakdown: ScoreItem[];
}

export interface DetailRow extends DetailResult {
  total: number | null;
  items: ScoreItem[];
}

/** Results in order (ranked first), each with its points; null when not computed yet. */
export function raceRows(results: DetailResult[], scores: DetailScore[]): DetailRow[] {
  const byAthlete = new Map(scores.map((s) => [s.athlete_id, s]));
  return [...results].sort(byResult).map((r) => {
    const score = byAthlete.get(r.athlete_id);
    return { ...r, total: score ? score.total : null, items: score ? score.breakdown.filter((i) => i.code !== 'BASE') : [] };
  });
}

export interface CalendarRound {
  id: number;
  number: number;
  start_date: string;
  end_date: string;
}

/** The round to show first: the first one not finished yet (today in Italy), or the last. */
export function currentRoundIndex(rounds: CalendarRound[], today: string): number {
  const i = rounds.findIndex((r) => r.end_date >= today);
  return i === -1 ? rounds.length - 1 : i;
}

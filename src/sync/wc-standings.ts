// Official World Cup standings (Luca, 23/11): read from FIS as they are, and checked
// against the points that our own race results give, so that a race we missed or read
// wrong shows up in the import log.

import { CUP_STANDING_CODES, type CupStandingCode, type FisCupStandingRow } from '@/fis/parse';
import { basePoints } from '@/scoring/race';
import { titleCase } from '@/sync/match';

export interface CupRace {
  id: number;
  discipline: string;
  gender: string;
  status: string;
  is_finals: boolean;
  is_world_champs: boolean;
  results_official: boolean;
}

export interface CupResult {
  race_id: number;
  athlete_id: number;
  rank: number | null;
  status: string;
}

export interface WcStandingRow {
  season: string;
  gender: 'M' | 'F';
  discipline: CupStandingCode;
  rank: number;
  points: number;
  fis_competitor_id: string;
  athlete_id: number | null;
  first_name: string;
  last_name: string;
  nation: string;
}

/** Rows to save: one per athlete and standing (overall and the four disciplines). */
export function toStandingRows(
  fis: FisCupStandingRow[],
  season: string,
  gender: 'M' | 'F',
  athleteOf: (competitorId: string) => number | null,
): WcStandingRow[] {
  return fis.flatMap((row) =>
    CUP_STANDING_CODES.flatMap((code) => {
      const s = row.standings[code];
      if (!s) return [];
      return [
        {
          season,
          gender,
          discipline: code,
          rank: s.rank,
          points: s.points,
          fis_competitor_id: row.competitorId,
          athlete_id: athleteOf(row.competitorId),
          first_name: row.firstName,
          last_name: titleCase(row.lastName),
          nation: row.nation,
        },
      ];
    }),
  );
}

/**
 * World Cup points from our results (World Championships do not count; at the finals
 * only the top 15 score), by athlete and standing.
 */
export function ourCupPoints(races: CupRace[], results: CupResult[], gender: 'M' | 'F'): Map<number, Partial<Record<CupStandingCode, number>>> {
  const counted = new Map(races.filter((r) => r.gender === gender && r.status === 'completed' && !r.is_world_champs).map((r) => [r.id, r]));
  const points = new Map<number, Partial<Record<CupStandingCode, number>>>();
  for (const result of results) {
    const race = counted.get(result.race_id);
    if (!race || result.status !== 'OK') continue;
    const p = basePoints(result.rank, race.is_finals);
    if (p === 0) continue;
    const mine = points.get(result.athlete_id) ?? {};
    for (const code of ['ALL', race.discipline as CupStandingCode]) mine[code as CupStandingCode] = (mine[code as CupStandingCode] ?? 0) + p;
    points.set(result.athlete_id, mine);
  }
  return points;
}

/**
 * Differences between FIS and our results, as readable lines (empty = aligned). Only
 * the four disciplines are compared one by one; the overall too, since there are no
 * other World Cup races (combined, parallel) in the calendar.
 */
export function compareCupStandings(
  fis: FisCupStandingRow[],
  ours: Map<number, Partial<Record<CupStandingCode, number>>>,
  athleteOf: (competitorId: string) => number | null,
): string[] {
  const differences: string[] = [];
  const seen = new Set<number>();
  for (const row of fis) {
    const id = athleteOf(row.competitorId);
    if (id !== null) seen.add(id);
    const mine = id === null ? {} : (ours.get(id) ?? {});
    for (const code of CUP_STANDING_CODES) {
      const official = row.standings[code]?.points ?? 0;
      const computed = mine[code] ?? 0;
      if (official !== computed) differences.push(`${row.lastName} ${row.firstName} ${code}: FIS ${official}, ours ${computed}`);
    }
  }
  for (const [id, mine] of ours) {
    if (!seen.has(id) && (mine.ALL ?? 0) > 0) differences.push(`athlete ${id}: ${mine.ALL} points in our results, not in the FIS standings`);
  }
  return differences;
}

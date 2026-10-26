import type { FisEntry } from '@/fis/parse';

export interface ResultRow {
  competitorId: string;
  bib: number | null;
  rank: number | null;
  status: FisEntry['status'];
  run1_rank: number | null;
  run2_rank: number | null;
  gap_to_winner_ms: number | null;
}

/** Rank by time, ties sharing the better rank: [50, 52, 50] → [1, 3, 1]. */
function ranksByTime(times: (number | null)[]): (number | null)[] {
  return times.map((t) => (t === null ? null : times.filter((o) => o !== null && o < t).length + 1));
}

/**
 * Turns a FIS result list into our result rows. FIS does not publish run ranks,
 * so they come from the run times (two-run disciplines only).
 */
export function toResultRows(entries: FisEntry[], twoRuns: boolean): ResultRow[] {
  const run1 = twoRuns ? ranksByTime(entries.map((e) => e.run1Ms)) : entries.map(() => null);
  const run2 = twoRuns ? ranksByTime(entries.map((e) => e.run2Ms)) : entries.map(() => null);
  const winnerMs = entries.find((e) => e.status === 'OK' && e.rank === 1)?.totalMs ?? null;

  return entries.map((e, i) => ({
    competitorId: e.competitorId,
    bib: e.bib,
    rank: e.status === 'OK' ? e.rank : null,
    status: e.status,
    run1_rank: run1[i],
    run2_rank: run2[i],
    gap_to_winner_ms:
      e.status === 'OK' && e.totalMs !== null && winnerMs !== null ? e.totalMs - winnerMs : null,
  }));
}

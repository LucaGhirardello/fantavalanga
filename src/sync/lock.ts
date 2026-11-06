import { romeToIso } from '@/lib/rome-time';

/** 1 hour (decided by Luca on 06/11/2026; it was 30 minutes). */
export const LOCK_MINUTES_BEFORE_FIRST_RACE = 60;
/** Start assumed when FIS has not published it yet (SPEC 3.6): 10:00 Italian time. */
export const ESTIMATED_START = '10:00';

export interface LockRace {
  race_date: string;
  start_time: string | null;
  status: string;
}

/**
 * Lock time of a round: 1 hour before its first race. Races without a known
 * start time count as starting at 10:00 Italian time. Null when every race is cancelled.
 */
export function roundLockAt(races: LockRace[]): string | null {
  const starts = races
    .filter((r) => r.status !== 'cancelled')
    .map((r) => Date.parse(r.start_time ?? romeToIso(r.race_date, ESTIMATED_START)));
  if (starts.length === 0) return null;
  return new Date(Math.min(...starts) - LOCK_MINUTES_BEFORE_FIRST_RACE * 60_000).toISOString();
}

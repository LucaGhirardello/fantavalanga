// "Oggi" card (SPEC 5b, C1): when each of my athletes should start, worked out
// from the start time and the bib number. Never FIS live timing (no permission):
// it is always an estimate, shown with "circa".

/** About one minute between two starters (SPEC 5b, C1); to be tuned after the first races. */
export const MINUTES_PER_BIB = 1;

export type StartPhase =
  /** More than an hour away: show the clock time. */
  | 'later'
  /** Within the hour: "tra circa 12 minuti". */
  | 'soon'
  /** From two minutes before to three after the estimate. */
  | 'now'
  /** Estimate passed: should be down already. */
  | 'done';

export interface StartEstimate {
  /** Estimated start of this bib (first run), epoch ms. */
  at: number;
  phase: StartPhase;
  /** Whole minutes left (0 when it is now or past). */
  minutes: number;
}

/** Estimated start of a bib in the first run. */
export function estimateStart(startIso: string, bib: number, now: number): StartEstimate {
  const at = Date.parse(startIso) + (Math.max(1, bib) - 1) * MINUTES_PER_BIB * 60_000;
  const left = at - now;
  const minutes = Math.max(0, Math.ceil(left / 60_000));
  const phase: StartPhase = left > 60 * 60_000 ? 'later' : left > 2 * 60_000 ? 'soon' : left > -3 * 60_000 ? 'now' : 'done';
  return { at, phase, minutes };
}

export interface TodayRace {
  id: number;
  start_time: string | null;
  run2_time: string | null;
  status: string;
}

export type RaceMoment = 'cancelled' | 'finished' | 'before' | 'run1' | 'between' | 'run2';

/** Roughly where a race is, from the clock alone (results flip it to "finished"). */
export function raceMoment(race: TodayRace, now: number): RaceMoment {
  if (race.status === 'cancelled') return 'cancelled';
  if (race.status === 'completed') return 'finished';
  if (!race.start_time || now < Date.parse(race.start_time)) return 'before';
  if (!race.run2_time) return 'run1';
  if (now >= Date.parse(race.run2_time)) return 'run2';
  // A first run of about 70 starters takes roughly an hour and a half.
  return now < Date.parse(race.start_time) + 90 * 60_000 ? 'run1' : 'between';
}

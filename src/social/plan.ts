// Social content kits (promotion plan, 24/12/2026): which kits are due now.
// Pure: the script scripts/social-kit.ts reads the database, asks this module what to
// prepare, draws the pictures and writes the texts. One kit = one folder on the
// `social-kit` branch, so a kit already there is never made twice.

export type KitRound = { id: number; number: number; start_date: string; end_date: string; lock_at: string | null };
export type KitRace = {
  id: number;
  round_id: number;
  race_date: string;
  start_time: string | null;
  location: string;
  discipline: 'SL' | 'GS' | 'SG' | 'DH';
  gender: 'M' | 'F';
  status: 'scheduled' | 'completed' | 'cancelled';
  is_world_champs: boolean;
  is_finals: boolean;
  /** The app's scene of the venue (assets/grafica/sfondi), and its FIS country code. */
  sfondo?: string | null;
  country?: string | null;
};

export type Kit =
  | { kind: 'anteprima'; id: string; round: KitRound; races: KitRace[] }
  | { kind: 'risultati'; id: string; date: string; round: KitRound; races: KitRace[]; roundOver: boolean };

/** A preview is made from 42 hours before the lineup lock until the lock. */
export const PREVIEW_HOURS = 42;
/** Results are made for race days up to this many days ago (a missed run catches up). */
export const RESULTS_DAYS = 2;

const HOUR = 3_600_000;

/** The calendar date in Italy (YYYY-MM-DD) of an instant. */
export function romeDay(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function previewId(round: KitRound): string {
  return `${round.start_date}-anteprima-giornata-${round.number}`;
}

export function resultsId(date: string): string {
  return `${date}-risultati`;
}

/**
 * The kits due at `now` and not yet in `done` (folder names already made), oldest first.
 * - anteprima: the round whose lineup locks within PREVIEW_HOURS.
 * - risultati: a race day (Italian date) of the last RESULTS_DAYS days on which every race
 *   that was not cancelled is completed; roundOver when it closes its round.
 */
export function dueKits(now: Date, rounds: KitRound[], races: KitRace[], done: ReadonlySet<string>): Kit[] {
  const kits: Kit[] = [];
  const byRound = new Map<number, KitRace[]>();
  for (const r of races) byRound.set(r.round_id, [...(byRound.get(r.round_id) ?? []), r]);
  const live = (list: KitRace[]) => list.filter((r) => r.status !== 'cancelled');
  const sorted = (list: KitRace[]) =>
    [...list].sort((a, b) => a.race_date.localeCompare(b.race_date) || (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.id - b.id);

  for (const round of rounds) {
    if (!round.lock_at) continue;
    const left = Date.parse(round.lock_at) - now.getTime();
    const roundRaces = live(byRound.get(round.id) ?? []);
    if (left > 0 && left <= PREVIEW_HOURS * HOUR && roundRaces.length > 0 && !done.has(previewId(round))) {
      kits.push({ kind: 'anteprima', id: previewId(round), round, races: sorted(roundRaces) });
    }
  }

  const today = romeDay(now);
  const roundById = new Map(rounds.map((r) => [r.id, r]));
  for (let back = RESULTS_DAYS; back >= 0; back--) {
    const day = addDays(today, -back);
    const dayRaces = live(races.filter((r) => r.race_date === day));
    if (dayRaces.length === 0 || dayRaces.some((r) => r.status !== 'completed')) continue;
    if (done.has(resultsId(day))) continue;
    const round = roundById.get(dayRaces[0].round_id);
    if (!round) continue;
    const rest = live(byRound.get(round.id) ?? []);
    const roundOver = rest.every((r) => r.status === 'completed') && !rest.some((r) => r.race_date > day);
    kits.push({ kind: 'risultati', id: resultsId(day), date: day, round, races: sorted(dayRaces), roundOver });
  }
  return kits;
}

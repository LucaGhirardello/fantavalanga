// Which weekend scene is behind the Team screen (SPEC 5b, H2; rules in
// assets/grafica/sfondi/sfondi.json). Pure: races and the time in, a scene key out.

export interface SceneRace {
  race_date: string;
  start_time: string | null;
  status: string;
  sfondo: string | null;
  gender: string;
  /** FIS country code of the venue ("ITA" for the Italian ones). */
  country?: string | null;
}

const italian = (r: SceneRace) => r.country === 'ITA';
/** The Italian races of the list when there are any (Luca, 17/12: they win over the others). */
const preferItaly = (rs: SceneRace[]) => (rs.some(italian) ? rs.filter(italian) : rs);

const romeDate = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/**
 * - The whole race week (Monday to Sunday, the races given are this week's): the scene of
 *   the venue, from Monday (Luca, 16/11: "lo sfondo della settimana corrente"); a week
 *   without races: "normale".
 * - On race days the scene of today's race (the one running or about to start); on the
 *   other days the next race of the team's athletes (`genders`: the sexes in the
 *   lineup), after the last race the scene of the last one.
 * - Night races and the World Championships have their own scenes (race.sfondo).
 * - Two venues at the same time (Luca, 17/12: Val Gardena and St. Moritz): the Italian
 *   venue wins. On race days an Italian race of today beats the others of today; on the
 *   other days the next Italian race of the week beats the team's athletes' next race.
 */
export function chooseScene(races: SceneRace[], now: number, genders: string[] = ['M', 'F']): string {
  const live = races.filter((r) => r.status !== 'cancelled').sort((a, b) => a.race_date.localeCompare(b.race_date) || (a.start_time ?? '').localeCompare(b.start_time ?? ''));
  if (live.length === 0) return 'normale';
  const today = romeDate(now);
  const scene = (r: SceneRace | undefined) => r?.sfondo || 'normale';
  const todays = preferItaly(live.filter((r) => r.race_date === today));
  if (todays.length > 0) {
    // The last one already started, otherwise the first of the day.
    const started = todays.filter((r) => r.start_time && Date.parse(r.start_time) <= now);
    return scene(started[started.length - 1] ?? todays[0]);
  }
  const ahead = preferItaly(live.filter((r) => r.race_date > today));
  const next = ahead.find((r) => genders.includes(r.gender)) ?? ahead[0];
  if (next) return scene(next);
  // After the last race of the week: the scene of the last day's races (an Italian one first).
  const lastDay = live.filter((r) => r.race_date === live[live.length - 1].race_date);
  const done = preferItaly(lastDay);
  return scene(done[done.length - 1]);
}

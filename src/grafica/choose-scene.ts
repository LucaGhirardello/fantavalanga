// Which weekend scene is behind the Team screen (SPEC 5b, H2; rules in
// assets/grafica/sfondi/sfondi.json). Pure: races and the time in, a scene key out.

export interface SceneRace {
  race_date: string;
  start_time: string | null;
  status: string;
  sfondo: string | null;
  gender: string;
}

const romeDate = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/**
 * - From the day of the week's first race to the evening of its last: the scene of
 *   the venue; on other days "normale".
 * - Two venues in the same week: on race days the scene of today's race (the one
 *   running or about to start), on the days in between the next race of the
 *   team's athletes (`genders`: the sexes in the lineup).
 * - Night races and the World Championships have their own scenes (race.sfondo).
 */
export function chooseScene(races: SceneRace[], now: number, genders: string[] = ['M', 'F']): string {
  const live = races.filter((r) => r.status !== 'cancelled').sort((a, b) => a.race_date.localeCompare(b.race_date) || (a.start_time ?? '').localeCompare(b.start_time ?? ''));
  if (live.length === 0) return 'normale';
  const today = romeDate(now);
  if (today < live[0].race_date || today > live[live.length - 1].race_date) return 'normale';
  const scene = (r: SceneRace | undefined) => r?.sfondo || 'normale';
  const todays = live.filter((r) => r.race_date === today);
  if (todays.length > 0) {
    // The last one already started, otherwise the first of the day.
    const started = todays.filter((r) => r.start_time && Date.parse(r.start_time) <= now);
    return scene(started[started.length - 1] ?? todays[0]);
  }
  const next = live.find((r) => r.race_date > today && genders.includes(r.gender)) ?? live.find((r) => r.race_date > today);
  return scene(next);
}

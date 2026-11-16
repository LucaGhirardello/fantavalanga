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
 * - The whole race week (Monday to Sunday, the races given are this week's): the scene of
 *   the venue, from Monday (Luca, 16/11: "lo sfondo della settimana corrente"); a week
 *   without races: "normale".
 * - On race days the scene of today's race (the one running or about to start); on the
 *   other days the next race of the team's athletes (`genders`: the sexes in the
 *   lineup), after the last race the scene of the last one.
 * - Night races and the World Championships have their own scenes (race.sfondo).
 */
export function chooseScene(races: SceneRace[], now: number, genders: string[] = ['M', 'F']): string {
  const live = races.filter((r) => r.status !== 'cancelled').sort((a, b) => a.race_date.localeCompare(b.race_date) || (a.start_time ?? '').localeCompare(b.start_time ?? ''));
  if (live.length === 0) return 'normale';
  const today = romeDate(now);
  const scene = (r: SceneRace | undefined) => r?.sfondo || 'normale';
  const todays = live.filter((r) => r.race_date === today);
  if (todays.length > 0) {
    // The last one already started, otherwise the first of the day.
    const started = todays.filter((r) => r.start_time && Date.parse(r.start_time) <= now);
    return scene(started[started.length - 1] ?? todays[0]);
  }
  const next = live.find((r) => r.race_date > today && genders.includes(r.gender)) ?? live.find((r) => r.race_date > today);
  return scene(next ?? live[live.length - 1]);
}

import type { AthleteStats, ListedAthlete } from './filter';

// Pure season numbers of the athletes (points, form, races left), tested without the database.

export interface ScoreRow {
  athlete_id: number;
  total: number;
  date: string;
}

/** Points, form (average of the last 3 races) and races of each athlete. */
export function computeStats(rows: ScoreRow[]): Map<number, AthleteStats> {
  const byAthlete = new Map<number, ScoreRow[]>();
  for (const r of rows) byAthlete.set(r.athlete_id, [...(byAthlete.get(r.athlete_id) ?? []), r]);
  const stats = new Map<number, AthleteStats>();
  for (const [id, list] of byAthlete) {
    const last = [...list].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
    stats.set(id, {
      points: list.reduce((s, r) => s + r.total, 0),
      form: last.length > 0 ? Math.round(last.reduce((s, r) => s + r.total, 0) / last.length) : null,
      races: list.length,
    });
  }
  return stats;
}

export interface UpcomingRace {
  gender: string;
  discipline: string;
}

/** Races left this season that the athlete could run (same gender, one of their disciplines). */
export function racesLeft(athlete: Pick<ListedAthlete, 'gender' | 'disciplines'>, upcoming: UpcomingRace[]): number {
  return upcoming.filter((r) => r.gender === athlete.gender && athlete.disciplines.includes(r.discipline)).length;
}

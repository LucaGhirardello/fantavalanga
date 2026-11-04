// Helpers for awarding jury bonuses by hand (watching TV or Instagram).

import type { AdminRace, AdminResult } from './api';

/** Jury points per athlete per race (SPEC 3.5). */
export const JURY_CAP = 15;

export interface JuryAthlete {
  id: number;
  first_name: string;
  last_name: string;
  nation: string;
}

export interface JuryCandidate {
  athleteId: number;
  name: string;
  /** "1", "DNF"… from the results; empty when results are not in yet. */
  result: string;
}

/**
 * Athletes to pick from: the race results first (in order), then, when searching,
 * anyone of the right gender in the price list, so a bonus can be given live,
 * before the results arrive.
 */
export function juryCandidates(
  results: Pick<AdminResult, 'athlete_id' | 'name' | 'rank' | 'status'>[],
  athletes: JuryAthlete[],
  query: string,
  limit = 10,
): JuryCandidate[] {
  const q = query.trim().toLowerCase();
  const matches = (name: string) => q === '' || name.toLowerCase().includes(q);
  const fromResults = results
    .filter((r) => matches(r.name))
    .map((r) => ({ athleteId: r.athlete_id, name: r.name, result: r.rank !== null ? String(r.rank) : r.status }));
  if (q === '' && fromResults.length > 0) return fromResults.slice(0, limit);
  const listed = new Set(results.map((r) => r.athlete_id));
  const fromList =
    q === ''
      ? []
      : athletes
          .filter((a) => !listed.has(a.id) && matches(`${a.first_name} ${a.last_name}`))
          .map((a) => ({ athleteId: a.id, name: `${a.first_name} ${a.last_name}`, result: '' }));
  return [...fromResults, ...fromList].slice(0, limit);
}

export type JuryWarning = 'not_finished' | 'no_result_yet' | 'over_cap';

/** What the admin should know before awarding: the bonus may end up worth less or nothing. */
export function juryWarnings(result: { status: string } | undefined, alreadyAwarded: number, points: number): JuryWarning[] {
  const warnings: JuryWarning[] = [];
  if (!result) warnings.push('no_result_yet');
  else if (result.status !== 'OK') warnings.push('not_finished');
  if (alreadyAwarded + points > JURY_CAP) warnings.push('over_cap');
  return warnings;
}

export const isUrl = (text: string) => /^https?:\/\/\S+$/i.test(text.trim());

/** Races to pick from when awarding: from a week ago to tomorrow, most recent first. */
export function recentRaces<T extends Pick<AdminRace, 'race_date' | 'status'>>(races: T[], today: string): T[] {
  const day = (offset: number) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const [from, to] = [day(-7), day(1)];
  return races
    .filter((r) => r.status !== 'cancelled' && r.race_date >= from && r.race_date <= to)
    .sort((a, b) => b.race_date.localeCompare(a.race_date));
}

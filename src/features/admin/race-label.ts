import { strings } from '@/constants/strings';

import type { AdminRace, AdminResult } from './api';

/** "Levi · Slalom F" */
export function raceTitle(race: Pick<AdminRace, 'location' | 'discipline' | 'gender'>) {
  const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
  return `${race.location} · ${discipline} ${race.gender}`;
}

/** Official / provisional / cancelled / scheduled. */
export function raceState(race: Pick<AdminRace, 'status' | 'results_official'>) {
  const t = strings.admin.raceList;
  if (race.status === 'cancelled') return t.cancelled;
  if (race.status === 'completed') return race.results_official ? t.official : t.provisional;
  return t.scheduled;
}

/** Ranked athletes first (by rank), then the others by status and bib. */
export function byResult(a: Pick<AdminResult, 'rank' | 'status' | 'bib'>, b: Pick<AdminResult, 'rank' | 'status' | 'bib'>) {
  if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
  if (a.rank !== null) return -1;
  if (b.rank !== null) return 1;
  return a.status.localeCompare(b.status) || (a.bib ?? 999) - (b.bib ?? 999);
}

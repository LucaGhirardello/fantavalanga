// Admin edits to the calendar: checks the form and turns it into a races row.

import { mondayOf, normalizeTime, parseDate, romeToIso } from '@/lib/rome-time';

export const DISCIPLINES = ['DH', 'SG', 'GS', 'SL'] as const;

export interface RaceForm {
  /** As typed: "13/11/2026" (or "2026-11-13"). */
  race_date: string;
  /** Start in Italian time ("10:30"), empty when not known yet. */
  time: string;
  location: string;
  country: string;
  discipline: string;
  gender: string;
  cancelled: boolean;
  is_world_champs: boolean;
  is_finals: boolean;
  results_official: boolean;
}

export interface RaceRow {
  round_id: number;
  race_date: string;
  start_time: string | null;
  location: string;
  country: string;
  discipline: string;
  gender: string;
  is_world_champs: boolean;
  is_finals: boolean;
  results_official: boolean;
}

export type RaceFormError = 'date' | 'time' | 'location' | 'country' | 'discipline' | 'gender' | 'no_round';

/** Checks the form; the race goes in the round of its week (Monday to Sunday). */
export function raceRowFromForm(
  form: RaceForm,
  rounds: { id: number; start_date: string }[],
): { row: RaceRow } | { error: RaceFormError } {
  const date = parseDate(form.race_date);
  if (date === null) return { error: 'date' };
  const time = form.time.trim() === '' ? null : normalizeTime(form.time);
  if (form.time.trim() !== '' && time === null) return { error: 'time' };
  const location = form.location.trim();
  if (location.length < 2) return { error: 'location' };
  const country = form.country.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(country)) return { error: 'country' };
  if (!(DISCIPLINES as readonly string[]).includes(form.discipline)) return { error: 'discipline' };
  if (form.gender !== 'M' && form.gender !== 'F') return { error: 'gender' };
  const round = rounds.find((r) => r.start_date === mondayOf(date));
  if (!round) return { error: 'no_round' };
  return {
    row: {
      round_id: round.id,
      race_date: date,
      start_time: time === null ? null : romeToIso(date, time),
      location,
      country,
      discipline: form.discipline,
      gender: form.gender,
      is_world_champs: form.is_world_champs,
      is_finals: form.is_finals,
      results_official: form.results_official,
    },
  };
}

/** New status after an edit: "cancelled" is a choice, otherwise it follows the results. */
export function raceStatus(cancelled: boolean, hasResults: boolean): 'cancelled' | 'completed' | 'scheduled' {
  if (cancelled) return 'cancelled';
  return hasResults ? 'completed' : 'scheduled';
}

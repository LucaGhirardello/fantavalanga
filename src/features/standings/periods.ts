import { dateLocale } from '@/i18n/locale';
// Which rounds and months have standings: the rounds with at least one completed race.

export interface PeriodRound {
  id: number;
  number: number;
  end_date: string;
}

export interface PeriodRace {
  round_id: number;
  status: string;
}

export function playedRounds<R extends PeriodRound>(rounds: R[], races: PeriodRace[]): R[] {
  const played = new Set(races.filter((r) => r.status === 'completed').map((r) => r.round_id));
  return rounds.filter((r) => played.has(r.id)).sort((a, b) => a.number - b.number);
}

/** Months of the played rounds, by the month of their Sunday (decided by Luca, 04/11/2026). */
export function playedMonths(rounds: PeriodRound[]): string[] {
  return [...new Set(rounds.map((r) => r.end_date.slice(0, 7)))].sort();
}

/** "2026-12" → "dicembre 2026" */
export function monthLabel(month: string): string {
  return new Date(`${month}-15T12:00:00Z`).toLocaleDateString(dateLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

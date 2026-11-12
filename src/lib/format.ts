// Dates are always shown in Italian time, wherever the user is.
const TIME_ZONE = 'Europe/Rome';

/** "sab 14 nov, 09:30" */
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('it-IT', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "14 nov" from a calendar date like "2026-11-14". */
export function formatDay(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
  });
}

/** "7 aprile 1994" from a calendar date. */
export function formatLongDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT', { timeZone: TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' });
}

/** "sab 14 nov" from a calendar date. */
export function formatWeekday(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** Time left until a moment, in Italian: "2 giorni e 5 ore", "3 ore e 10 minuti", "8 minuti"; null if past. */
export function timeLeft(untilIso: string, now: number = Date.now()): string | null {
  const minutes = Math.floor((Date.parse(untilIso) - now) / 60_000);
  if (minutes < 0) return null;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const unit = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (days > 0) return hours > 0 ? `${unit(days, 'giorno', 'giorni')} e ${unit(hours, 'ora', 'ore')}` : unit(days, 'giorno', 'giorni');
  if (hours > 0) return mins > 0 ? `${unit(hours, 'ora', 'ore')} e ${unit(mins, 'minuto', 'minuti')}` : unit(hours, 'ora', 'ore');
  return unit(mins, 'minuto', 'minuti');
}

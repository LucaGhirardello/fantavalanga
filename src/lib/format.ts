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

/** "sab 14 nov" from a calendar date. */
export function formatWeekday(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('it-IT', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

// Times of day are entered and shown in Italian time (Europe/Rome), whatever the
// device's time zone. No date library needed: Intl gives the offset.

const TIME_ZONE = 'Europe/Rome';

/** Offset of Italian time from UTC at a given instant, in minutes (60 or 120). */
function romeOffsetMinutes(instant: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return Math.round((asUtc - Math.floor(instant.getTime() / 60_000) * 60_000) / 60_000);
}

/** "2027-03-12" + "10:30" (Italian time) → ISO instant in UTC. */
export function romeToIso(date: string, time: string): string {
  const guess = new Date(`${date}T${time}:00Z`);
  const offset = romeOffsetMinutes(guess);
  return new Date(guess.getTime() - offset * 60_000).toISOString();
}

/** ISO instant → "10:30" in Italian time. */
export function isoToRomeTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('it-IT', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** Monday of the week of a calendar date ("2027-03-12" → "2027-03-08"). */
export function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** True for a real calendar date written as YYYY-MM-DD. */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  return new Date(`${text}T00:00:00Z`).toISOString().slice(0, 10) === text;
}

/** "09:30" or "9.30" → "09:30"; null when not a valid time of day. */
export function normalizeTime(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/** "13/11/2026" or "13.11.2026" or "2026-11-13" → "2026-11-13"; null when not a real date. */
export function parseDate(text: string): string | null {
  const t = text.trim();
  const it = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  const iso = it ? `${it[3]}-${it[2].padStart(2, '0')}-${it[1].padStart(2, '0')}` : t;
  return isIsoDate(iso) ? iso : null;
}

/** "2026-11-13" → "13/11/2026" */
export function formatDateIt(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

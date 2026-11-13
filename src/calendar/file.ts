// Where the season's .ics file lives (SPEC 5b, F5): a public Supabase Storage
// bucket, rewritten by the FIS import after every run.

export const CALENDAR_BUCKET = 'calendar';
export const CALENDAR_FILE = 'fantavalanga.ics';

/** https://…/storage/v1/object/public/calendar/fantavalanga.ics */
export function calendarUrl(base: string = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''): string {
  return `${base}/storage/v1/object/public/${CALENDAR_BUCKET}/${CALENDAR_FILE}`;
}

/** The same address with webcal://, which makes iPhone and Mac offer "Subscribe". */
export function webcalUrl(base?: string): string {
  return calendarUrl(base).replace(/^https?:\/\//, 'webcal://');
}

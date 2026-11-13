// The season as an iCalendar file (SPEC 5b, F5): every race, and every round's
// lock with a reminder an hour before. Calendar apps subscribe to it and pick up
// changed times by themselves. Pure function: data in, text out.

import { strings } from '@/constants/strings';

const t = strings.ics;

export interface IcsRace {
  id: number;
  race_date: string;
  start_time: string | null;
  run2_time: string | null;
  location: string;
  country: string;
  discipline: string;
  gender: string;
  status: string;
}

export interface IcsRound {
  id: number;
  number: number;
  lock_at: string | null;
}

const ROME = 'Europe/Rome';
const HOUR = 3_600_000;

/** 20261114T090000Z */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
/** 20261114 */
const day = (date: string) => date.replace(/-/g, '');
const nextDay = (date: string) => day(new Date(Date.parse(`${date}T12:00:00Z`) + 24 * HOUR).toISOString().slice(0, 10));
const romeTime = (iso: string) => new Date(iso).toLocaleTimeString('it-IT', { timeZone: ROME, hour: '2-digit', minute: '2-digit' });

/** Text values escape backslashes, semicolons, commas and newlines (RFC 5545, 3.3.11). */
export const escapeText = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Lines longer than 75 bytes continue on the next line after a space (RFC 5545, 3.1). */
export function fold(line: string): string {
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  if (bytes(line) <= 75) return line;
  const parts: string[] = [];
  let current = '';
  for (const ch of line) {
    const limit = parts.length === 0 ? 75 : 74;
    if (bytes(current + ch) > limit) {
      parts.push(current);
      current = ch;
    } else current += ch;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function raceEvent(race: IcsRace, stamp: string): string[] {
  const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
  const gender = (strings.genders[race.gender] ?? race.gender).toLowerCase();
  const cancelled = race.status === 'cancelled';
  const summary = `${cancelled ? `${t.cancelled} · ` : ''}${t.race(discipline, gender, race.location)}`;
  const lines = ['BEGIN:VEVENT', `UID:race-${race.id}@fantavalanga`, `DTSTAMP:${stamp}`, `SUMMARY:${escapeText(summary)}`];
  if (race.start_time) {
    const start = Date.parse(race.start_time);
    // Single run about 2 hours; two runs until about 1h30 after the second starts.
    const end = race.run2_time ? Date.parse(race.run2_time) + 1.5 * HOUR : start + 2 * HOUR;
    lines.push(`DTSTART:${utc(start)}`, `DTEND:${utc(end)}`);
    const text = race.run2_time ? t.runs(romeTime(race.start_time), romeTime(race.run2_time)) : t.oneRun(romeTime(race.start_time));
    lines.push(`DESCRIPTION:${escapeText(text)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${day(race.race_date)}`, `DTEND;VALUE=DATE:${nextDay(race.race_date)}`, `DESCRIPTION:${escapeText(t.timeUnknown)}`);
  }
  lines.push(`LOCATION:${escapeText(`${race.location} (${race.country})`)}`, 'TRANSP:TRANSPARENT');
  if (cancelled) lines.push('STATUS:CANCELLED');
  lines.push('END:VEVENT');
  return lines;
}

function lockEvent(round: IcsRound, stamp: string): string[] {
  const at = Date.parse(round.lock_at!);
  return [
    'BEGIN:VEVENT',
    `UID:lock-${round.id}@fantavalanga`,
    `DTSTAMP:${stamp}`,
    `SUMMARY:${escapeText(t.lock(round.number))}`,
    `DESCRIPTION:${escapeText(t.lockText(round.number))}`,
    `DTSTART:${utc(at)}`,
    `DTEND:${utc(at + 15 * 60_000)}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(t.lockAlarm(round.number))}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
  ];
}

/** The whole calendar file, with CRLF line ends as the standard asks. */
export function buildIcs(races: IcsRace[], rounds: IcsRound[], now: number = Date.now()): string {
  const stamp = utc(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//skigame//calendar//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(t.calendarName)}`,
    `X-WR-CALDESC:${escapeText(t.calendarDescription)}`,
    `X-WR-TIMEZONE:${ROME}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    ...[...races].sort((a, b) => a.race_date.localeCompare(b.race_date) || a.id - b.id).flatMap((r) => raceEvent(r, stamp)),
    ...rounds.filter((r) => r.lock_at).flatMap((r) => lockEvent(r, stamp)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

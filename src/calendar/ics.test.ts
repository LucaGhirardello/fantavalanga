import { describe, expect, it } from 'vitest';

import { buildIcs, escapeText, fold } from './ics';

const race = {
  id: 3,
  race_date: '2026-11-14',
  start_time: '2026-11-14T09:00:00Z',
  run2_time: '2026-11-14T12:00:00Z',
  location: 'Levi',
  country: 'FIN',
  discipline: 'SL',
  gender: 'F',
  status: 'scheduled',
};
const now = Date.parse('2026-11-13T10:00:00Z');

describe('buildIcs', () => {
  const ics = buildIcs(
    [
      race,
      { ...race, id: 6, race_date: '2026-11-28', start_time: null, run2_time: null, location: 'Copper Mountain', country: 'USA', discipline: 'SG', gender: 'M' },
      { ...race, id: 7, start_time: '2026-11-28T15:30:00Z', run2_time: null, location: 'Killington', country: 'USA', status: 'cancelled' },
    ],
    [{ id: 2, number: 2, lock_at: '2026-11-14T08:00:00Z' }, { id: 4, number: 4, lock_at: null }],
    now,
  );
  const lines = ics.split('\r\n');

  it('is a calendar with CRLF line ends', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
  });
  it('has the race with both runs in Italian time', () => {
    expect(lines).toContain('UID:race-3@fantavalanga');
    expect(lines).toContain('SUMMARY:Slalom femminile · Levi');
    expect(lines).toContain('DTSTART:20261114T090000Z');
    expect(lines).toContain('DTEND:20261114T133000Z');
    expect(ics).toContain('DESCRIPTION:1ª manche 10:00\\, 2ª manche 13:00 (ora italiana).');
  });
  it('shows a race without a start time as an all-day event', () => {
    expect(lines).toContain('DTSTART;VALUE=DATE:20261128');
    expect(lines).toContain('DTEND;VALUE=DATE:20261129');
  });
  it('marks cancelled races', () => {
    expect(ics).toContain('SUMMARY:ANNULLATA · Slalom femminile · Killington');
    expect(lines).toContain('STATUS:CANCELLED');
  });
  it('has the lock with a reminder an hour before, only for rounds with a lock time', () => {
    expect(lines).toContain('UID:lock-2@fantavalanga');
    expect(lines).toContain('TRIGGER:-PT1H');
    expect(lines).not.toContain('UID:lock-4@fantavalanga');
  });
});

describe('text helpers', () => {
  it('escapes commas, semicolons and newlines', () => {
    expect(escapeText('a, b; c\nd\\e')).toBe('a\\, b\; c\\nd\\\\e');
  });
  it('folds long lines at 75 bytes without splitting letters', () => {
    const line = `DESCRIPTION:${'è'.repeat(60)}`;
    const folded = fold(line).split('\r\n');
    expect(folded.length).toBeGreaterThan(1);
    for (const part of folded) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(line);
  });
});

import { describe, expect, it } from 'vitest';

import { isIsoDate, isoToRomeTime, mondayOf, normalizeTime, romeToIso } from '@/lib/rome-time';

import { roundLockAt } from './lock';

describe('Italian time', () => {
  it('converts winter and summer time', () => {
    expect(romeToIso('2027-03-12', '10:30')).toBe('2027-03-12T09:30:00.000Z');
    expect(romeToIso('2026-10-24', '10:00')).toBe('2026-10-24T08:00:00.000Z');
    expect(isoToRomeTime('2027-03-12T09:30:00.000Z')).toBe('10:30');
  });
  it('finds the Monday and checks dates and times', () => {
    expect(mondayOf('2027-03-12')).toBe('2027-03-08');
    expect(mondayOf('2027-03-08')).toBe('2027-03-08');
    expect(mondayOf('2027-03-14')).toBe('2027-03-08');
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2027-03-12')).toBe(true);
    expect(normalizeTime('9.30')).toBe('09:30');
    expect(normalizeTime('24:00')).toBeNull();
  });
});

describe('roundLockAt', () => {
  it('locks 30 minutes before the first race', () => {
    expect(
      roundLockAt([
        { race_date: '2027-03-13', start_time: '2027-03-13T09:30:00Z', status: 'scheduled' },
        { race_date: '2027-03-12', start_time: '2027-03-12T10:00:00Z', status: 'scheduled' },
      ]),
    ).toBe('2027-03-12T09:30:00.000Z');
  });
  it('estimates 10:00 Italian time when the start is unknown, ignoring cancelled races', () => {
    expect(
      roundLockAt([
        { race_date: '2027-03-11', start_time: null, status: 'cancelled' },
        { race_date: '2027-03-12', start_time: null, status: 'scheduled' },
        { race_date: '2027-03-13', start_time: '2027-03-13T08:00:00Z', status: 'scheduled' },
      ]),
    ).toBe('2027-03-12T08:30:00.000Z');
    expect(roundLockAt([{ race_date: '2027-03-12', start_time: null, status: 'cancelled' }])).toBeNull();
  });
});

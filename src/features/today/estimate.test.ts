import { describe, expect, it } from 'vitest';

import { estimateStart, raceMoment } from './estimate';

const start = '2026-11-14T09:00:00Z';
const at = (hhmm: string) => Date.parse(`2026-11-14T${hhmm}:00Z`);

describe('estimateStart', () => {
  it('adds about a minute per bib', () => {
    expect(estimateStart(start, 1, at('08:00')).at).toBe(at('09:00'));
    expect(estimateStart(start, 22, at('08:00')).at).toBe(at('09:21'));
  });
  it('says how long is left', () => {
    expect(estimateStart(start, 22, at('07:00'))).toMatchObject({ phase: 'later' });
    expect(estimateStart(start, 22, at('09:09'))).toMatchObject({ phase: 'soon', minutes: 12 });
    expect(estimateStart(start, 22, at('09:20'))).toMatchObject({ phase: 'now' });
    expect(estimateStart(start, 22, at('09:23'))).toMatchObject({ phase: 'now', minutes: 0 });
    expect(estimateStart(start, 22, at('09:30'))).toMatchObject({ phase: 'done', minutes: 0 });
  });
});

describe('raceMoment', () => {
  const race = { id: 1, start_time: start, run2_time: '2026-11-14T12:00:00Z', status: 'scheduled' };
  it('follows the clock', () => {
    expect(raceMoment(race, at('08:59'))).toBe('before');
    expect(raceMoment(race, at('09:30'))).toBe('run1');
    expect(raceMoment(race, at('11:00'))).toBe('between');
    expect(raceMoment(race, at('12:10'))).toBe('run2');
    expect(raceMoment({ ...race, run2_time: null }, at('11:00'))).toBe('run1');
    expect(raceMoment({ ...race, start_time: null }, at('11:00'))).toBe('before');
  });
  it('results and cancellations win over the clock', () => {
    expect(raceMoment({ ...race, status: 'completed' }, at('09:30'))).toBe('finished');
    expect(raceMoment({ ...race, status: 'cancelled' }, at('09:30'))).toBe('cancelled');
  });
});

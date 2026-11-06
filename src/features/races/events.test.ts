import { describe, expect, it } from 'vitest';

import { eventDates, groupEvents } from './events';

const race = (id: number, race_date: string, location: string, country = 'FIN', worlds = false, finals = false) => ({
  id,
  race_date,
  location,
  country,
  is_world_champs: worlds,
  is_finals: finals,
});

describe('groupEvents', () => {
  it('puts the races of a venue on one row, in date order', () => {
    const events = groupEvents([
      race(2, '2026-11-15', 'Levi'),
      race(1, '2026-11-14', 'Levi'),
      race(3, '2026-11-14', 'Gurgl', 'AUT'),
    ]);
    expect(events.map((e) => [e.location, e.from, e.to, e.races.map((r) => r.id)])).toEqual([
      ['Levi', '2026-11-14', '2026-11-15', [1, 2]],
      ['Gurgl', '2026-11-14', '2026-11-14', [3]],
    ]);
  });
  it('marks World Championships and Finals', () => {
    const [worlds] = groupEvents([race(1, '2027-02-04', 'Crans-Montana', 'SUI', true), race(2, '2027-02-05', 'Crans-Montana', 'SUI', true)]);
    expect(worlds.worlds).toBe(true);
    const [finals] = groupEvents([race(3, '2027-03-20', 'Sun Valley', 'USA', false, true)]);
    expect(finals.finals).toBe(true);
  });
});

describe('eventDates', () => {
  it('writes the dates like the FIS calendar, in Italian', () => {
    expect(eventDates('2026-11-14', '2026-11-14')).toBe('14 NOV');
    expect(eventDates('2026-11-14', '2026-11-15')).toBe('14–15 NOV');
    expect(eventDates('2026-11-28', '2026-12-01')).toBe('28 NOV – 1 DIC');
  });
});

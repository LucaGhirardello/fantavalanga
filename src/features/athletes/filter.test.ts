import { describe, expect, it } from 'vitest';

import { filterAthletes, fuzzyMatch, NO_FILTERS, type AthleteStats, type ListedAthlete } from './filter';

const athlete = (overrides: Partial<ListedAthlete>): ListedAthlete => ({
  id: 0,
  first_name: 'A',
  last_name: 'B',
  gender: 'M',
  nation: 'ITA',
  disciplines: [],
  price: 5,
  popularity: 0,
  ...overrides,
});

const list = [
  athlete({ id: 1, first_name: 'Marco', last_name: 'Odermatt', nation: 'SUI', disciplines: ['DH', 'SG', 'GS'], price: 35, popularity: 15000 }),
  athlete({ id: 2, first_name: 'Sofia', last_name: 'Goggia', gender: 'F', disciplines: ['DH', 'SG', 'GS'], price: 23, popularity: 12000 }),
  athlete({ id: 3, first_name: 'Loïc', last_name: 'Meillard', nation: 'SUI', disciplines: ['GS', 'SL'], price: 22, popularity: 4000 }),
  athlete({ id: 4, first_name: 'Asja', last_name: 'Zenere', gender: 'F', disciplines: ['GS'], price: 8, popularity: 600 }),
  athlete({ id: 5, first_name: 'Lindsey', last_name: 'Vonn', gender: 'F', nation: 'USA', disciplines: ['DH', 'SG'], price: 13, popularity: 100000 }),
  athlete({ id: 6, first_name: 'Alex', last_name: 'Vinatzer', disciplines: ['SL', 'GS'], price: 10, popularity: 900 }),
];
const ids = (result: ListedAthlete[]) => result.map((a) => a.id);
const women = { ...NO_FILTERS, gender: 'F' as const };
const men = { ...NO_FILTERS, gender: 'M' as const };

const stats = new Map<number, AthleteStats>([
  [1, { points: 300, form: 80, races: 4 }],
  [3, { points: 90, form: 20, races: 4 }],
  [6, { points: 120, form: 45, races: 4 }],
]);

describe('filterAthletes', () => {
  it('lists one gender at a time, always the most expensive first', () => {
    expect(ids(filterAthletes(list, women))).toEqual([2, 5, 4]);
    expect(ids(filterAthletes(list, men))).toEqual([1, 3, 6]);
  });

  it('keeps athletes in any of the chosen disciplines', () => {
    expect(ids(filterAthletes(list, { ...men, quick: ['SL'] }))).toEqual([3, 6]);
    expect(ids(filterAthletes(list, { ...women, quick: ['DH', 'GS'] }))).toEqual([2, 5, 4]);
  });

  it('applies Italians, up to 10 and in form together', () => {
    expect(ids(filterAthletes(list, { ...men, quick: ['italians'] }))).toEqual([6]);
    expect(ids(filterAthletes(list, { ...women, quick: ['upTo10'] }))).toEqual([4]);
    expect(ids(filterAthletes(list, { ...men, quick: ['inForm'] }, stats))).toEqual([1, 6]);
    expect(ids(filterAthletes(list, { ...men, quick: ['inForm', 'italians'] }, stats))).toEqual([6]);
  });

  it('breaks ties on the price with popularity', () => {
    const twins = [athlete({ id: 7, price: 10, popularity: 50 }), athlete({ id: 8, price: 10, popularity: 900 }), athlete({ id: 9, price: 12 })];
    expect(ids(filterAthletes(twins, men))).toEqual([9, 8, 7]);
  });

  it('never offers an athlete out of the price list (retired)', () => {
    const list = [athlete({ id: 1, price: 20, active: false }), athlete({ id: 2, price: 10 }), athlete({ id: 3, price: 8, active: true })];
    expect(ids(filterAthletes(list, men))).toEqual([2, 3]);
  });


  it('finds names with accents, case and small typos ignored', () => {
    expect(ids(filterAthletes(list, { ...men, search: 'loic' }))).toEqual([3]);
    expect(ids(filterAthletes(list, { ...men, search: 'odermat' }))).toEqual([1]);
    expect(ids(filterAthletes(list, { ...women, search: 'GOGIA' }))).toEqual([2]);
  });
});

describe('fuzzyMatch', () => {
  it('forgives one typo in short searches and two in long ones', () => {
    expect(fuzzyMatch('odermat', 'Marco Odermatt')).toBe(true);
    expect(fuzzyMatch('shifrin', 'Mikaela Shiffrin')).toBe(true);
    expect(fuzzyMatch('brignnoe', 'Federica Brignone')).toBe(true);
    expect(fuzzyMatch('kristofersen', 'Henrik Kristoffersen')).toBe(true);
  });

  it('does not match unrelated names or very short wrong searches', () => {
    expect(fuzzyMatch('odermatt', 'Federica Brignone')).toBe(false);
    expect(fuzzyMatch('abc', 'Marco Odermatt')).toBe(false);
    expect(fuzzyMatch('mar', 'Marco Odermatt')).toBe(true);
  });
});

describe('computeStats', () => {
  it('sums the points and averages the last three races', async () => {
    const { computeStats, racesLeft } = await import('./stats-core');
    const s = computeStats([
      { athlete_id: 1, total: 100, date: '2026-10-25' },
      { athlete_id: 1, total: 10, date: '2026-11-15' },
      { athlete_id: 1, total: 40, date: '2026-11-22' },
      { athlete_id: 1, total: 70, date: '2026-11-29' },
      { athlete_id: 2, total: 5, date: '2026-11-29' },
    ]);
    expect(s.get(1)).toEqual({ points: 220, form: 40, races: 4 });
    expect(s.get(2)).toEqual({ points: 5, form: 5, races: 1 });
    expect(racesLeft({ gender: 'M', disciplines: ['SL', 'GS'] }, [
      { gender: 'M', discipline: 'SL' },
      { gender: 'M', discipline: 'DH' },
      { gender: 'F', discipline: 'SL' },
      { gender: 'M', discipline: 'GS' },
    ])).toBe(2);
  });
});

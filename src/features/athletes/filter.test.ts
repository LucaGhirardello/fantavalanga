import { describe, expect, it } from 'vitest';

import { filterAthletes, nationsOf, NO_FILTERS, type ListedAthlete } from './filter';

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
];
const ids = (result: ListedAthlete[]) => result.map((a) => a.id);

describe('filterAthletes', () => {
  it('sorts by popularity when no filter is set', () => {
    expect(ids(filterAthletes(list, NO_FILTERS))).toEqual([5, 1, 2, 3, 4]);
  });

  it('filters by gender, discipline and nation', () => {
    expect(ids(filterAthletes(list, { ...NO_FILTERS, gender: 'F' }))).toEqual([5, 2, 4]);
    expect(ids(filterAthletes(list, { ...NO_FILTERS, discipline: 'SL' }))).toEqual([3]);
    expect(ids(filterAthletes(list, { ...NO_FILTERS, nation: 'SUI' }))).toEqual([1, 3]);
  });

  it('filters by price range', () => {
    expect(ids(filterAthletes(list, { ...NO_FILTERS, priceRange: 'low' }))).toEqual([4]);
    expect(ids(filterAthletes(list, { ...NO_FILTERS, priceRange: 'mid' }))).toEqual([5]);
    expect(ids(filterAthletes(list, { ...NO_FILTERS, priceRange: 'high' }))).toEqual([1, 2, 3]);
  });

  it('searches by name ignoring accents and case', () => {
    expect(ids(filterAthletes(list, { ...NO_FILTERS, search: 'loic' }))).toEqual([3]);
    expect(ids(filterAthletes(list, { ...NO_FILTERS, search: 'GOGG' }))).toEqual([2]);
  });

  it('combines filters', () => {
    expect(ids(filterAthletes(list, { ...NO_FILTERS, gender: 'M', discipline: 'GS', priceRange: 'high' }))).toEqual([1, 3]);
  });
});

describe('nationsOf', () => {
  it('lists nations with more athletes first', () => {
    expect(nationsOf(list)).toEqual(['ITA', 'SUI', 'USA']);
  });
});

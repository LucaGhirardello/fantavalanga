export type GenderFilter = 'all' | 'M' | 'F';
export type PriceRange = 'all' | 'low' | 'mid' | 'high';
export type DisciplineCode = 'DH' | 'SG' | 'GS' | 'SL';

export const DISCIPLINES: readonly DisciplineCode[] = ['DH', 'SG', 'GS', 'SL'];
export const PRICE_RANGES: readonly PriceRange[] = ['all', 'low', 'mid', 'high'];

export interface ListedAthlete {
  id: number;
  first_name: string;
  last_name: string;
  gender: string;
  nation: string;
  disciplines: string[];
  price: number;
  popularity: number;
  /** Square photo from Wikimedia Commons in Supabase Storage (null: initials). */
  photo_path?: string | null;
}

export interface AthleteFilters {
  search: string;
  gender: GenderFilter;
  discipline: DisciplineCode | null;
  priceRange: PriceRange;
  nation: string | null;
}

export const NO_FILTERS: AthleteFilters = {
  search: '',
  gender: 'all',
  discipline: null,
  priceRange: 'all',
  nation: null,
};

function inPriceRange(price: number, range: PriceRange): boolean {
  switch (range) {
    case 'low':
      return price <= 10;
    case 'mid':
      return price >= 11 && price <= 20;
    case 'high':
      return price > 20;
    default:
      return true;
  }
}

// Accents and case are ignored, so "loic" finds "Loïc".
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Applies the price-list filters and sorts by popularity (most popular first). */
export function filterAthletes<T extends ListedAthlete>(athletes: T[], filters: AthleteFilters): T[] {
  const query = fold(filters.search.trim());
  return athletes
    .filter(
      (a) =>
        (filters.gender === 'all' || a.gender === filters.gender) &&
        (filters.discipline === null || a.disciplines.includes(filters.discipline)) &&
        (filters.nation === null || a.nation === filters.nation) &&
        inPriceRange(a.price, filters.priceRange) &&
        (query === '' || fold(`${a.first_name} ${a.last_name}`).includes(query)),
    )
    .sort((a, b) => b.popularity - a.popularity || b.price - a.price);
}

/** Nations present in the list, the ones with more athletes first. */
export function nationsOf(athletes: ListedAthlete[]): string[] {
  const counts = new Map<string, number>();
  for (const a of athletes) counts.set(a.nation, (counts.get(a.nation) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([nation]) => nation);
}

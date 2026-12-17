// Price list filters (SPEC 5b, A3): men/women switch, quick filters, sort orders
// and a search that forgives typos.

export type GenderFilter = 'M' | 'F';
export type DisciplineCode = 'DH' | 'SG' | 'GS' | 'SL';
export type QuickFilter = 'SL' | 'GS' | 'SG' | 'DH' | 'italians' | 'upTo10' | 'inForm';

export const QUICK_FILTERS: readonly QuickFilter[] = ['SL', 'GS', 'SG', 'DH', 'italians', 'upTo10', 'inForm'];

export interface ListedAthlete {
  id: number;
  first_name: string;
  last_name: string;
  gender: string;
  nation: string;
  disciplines: string[];
  price: number;
  popularity: number;
  /** Square photo from Wikimedia Commons in Supabase Storage (null: flag). */
  photo_path?: string | null;
  /** False: out of the price list (e.g. retired). Shown in the teams that have them, never offered. */
  active?: boolean;
}

/** In the price list: athletes switched off by the admin are never offered (17/12/2026). */
export function inPriceList(a: ListedAthlete): boolean {
  return a.active !== false;
}

/** This season's numbers of an athlete (see stats.ts). */
export interface AthleteStats {
  /** FantaValanga points this season. */
  points: number;
  /** Average points of the last 3 races (null before the first race). */
  form: number | null;
  races: number;
}

export interface AthleteFilters {
  search: string;
  gender: GenderFilter;
  quick: QuickFilter[];
}

export const NO_FILTERS: AthleteFilters = { search: '', gender: 'F', quick: [] };

/** Price of the "Fino a 10" filter. */
export const CHEAP_PRICE = 10;
/** "In forma": at least this average in the last 3 races (a 6th place is worth 40). */
export const IN_FORM_POINTS = 40;

/** Points for each credit spent (0 before the first race). */
export const pointsPerCredit = (points: number, price: number) => (price > 0 ? points / price : 0);

// Accents and case are ignored, so "loic" finds "Loïc".
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Edit distance with swaps of two letters counted as one edit (Damerau–Levenshtein, restricted). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * True when the name contains the search, or one of its words starts with
 * something close to it: one typo every few letters ("odermat" finds Odermatt,
 * "shifrin" finds Shiffrin).
 */
export function fuzzyMatch(query: string, name: string): boolean {
  const q = fold(query.trim());
  if (q === '') return true;
  const n = fold(name);
  if (n.includes(q)) return true;
  const allowed = q.length <= 3 ? 0 : q.length <= 6 ? 1 : 2;
  if (allowed === 0) return false;
  const words = [...n.split(/[\s-]+/), n.replace(/[\s-]+/g, '')];
  return words.some((w) => {
    // Compare with the start of the word, a letter shorter or longer too.
    for (const len of [q.length - 1, q.length, q.length + 1]) {
      if (len > 0 && len <= w.length && distance(q, w.slice(0, len)) <= allowed) return true;
    }
    return false;
  });
}

function passesQuick(a: ListedAthlete, f: QuickFilter, stats: AthleteStats | undefined): boolean {
  switch (f) {
    case 'italians':
      return a.nation === 'ITA';
    case 'upTo10':
      return a.price <= CHEAP_PRICE;
    case 'inForm':
      return (stats?.form ?? 0) >= IN_FORM_POINTS;
    default:
      return a.disciplines.includes(f);
  }
}

/**
 * Applies the price-list filters. Always ordered by price, the most expensive
 * first (Luca, 16/11/2026: no other orders); popularity breaks ties.
 */
export function filterAthletes<T extends ListedAthlete>(athletes: T[], filters: AthleteFilters, stats: Map<number, AthleteStats> = new Map()): T[] {
  // Discipline filters together mean "any of them"; the others must all hold.
  const isDiscipline = (f: QuickFilter): f is DisciplineCode => f === 'SL' || f === 'GS' || f === 'SG' || f === 'DH';
  const disciplines = filters.quick.filter(isDiscipline);
  const others = filters.quick.filter((f) => !isDiscipline(f));
  return athletes
    .filter(inPriceList)
    .filter(
      (a) =>
        a.gender === filters.gender &&
        (disciplines.length === 0 || disciplines.some((d) => passesQuick(a, d, undefined))) &&
        others.every((f) => passesQuick(a, f, stats.get(a.id))) &&
        fuzzyMatch(filters.search, `${a.first_name} ${a.last_name}`),
    )
    .sort((a, b) => b.price - a.price || b.popularity - a.popularity);
}

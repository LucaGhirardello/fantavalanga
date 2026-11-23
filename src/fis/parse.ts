// Readers for the public FIS results pages (www.fis-ski.com/DB/...).
// Pure functions: HTML string in, plain data out. Tested on saved pages in ./fixtures.

export type FisDiscipline = 'DH' | 'SG' | 'GS' | 'SL';
export type FisGender = 'M' | 'F';
export type FisStatus = 'OK' | 'DNF' | 'DNS' | 'DSQ' | 'DNQ_RUN2';

export interface FisRace {
  raceId: string;
  /** Local race date (e.g. 2026-10-24); published before the start time. */
  date: string | null;
  /** Start of the first run, ISO 8601 with offset (e.g. 2026-10-24T10:30:00+02:00). */
  start: string | null;
  /** Start of the second run (slalom and giant slalom), when FIS has published it. */
  run2Start: string | null;
  discipline: FisDiscipline;
  gender: FisGender;
  /** FIS category, e.g. WC (World Cup) or WSC (World Championships). */
  category: string;
  cancelled: boolean;
  /** True when every run has official results. */
  official: boolean;
}

export interface FisEntry {
  competitorId: string;
  fisCode: string;
  bib: number | null;
  rank: number | null;
  status: FisStatus;
  /** As written by FIS: surname in capitals, without accents (e.g. "OEHLUND"). */
  lastName: string;
  firstName: string;
  nation: string;
  birthYear: number | null;
  run1Ms: number | null;
  run2Ms: number | null;
  totalMs: number | null;
}

const DISCIPLINES: Record<string, FisDiscipline> = {
  Downhill: 'DH',
  'Super G': 'SG',
  'Super-G': 'SG',
  'Giant Slalom': 'GS',
  Slalom: 'SL',
};

const ENTITIES: Record<string, string> = { amp: '&', nbsp: ' ', quot: '"', lt: '<', gt: '>', '#039': "'", apos: "'" };

function decode(text: string): string {
  return text
    .replace(/&([a-z]+|#\d+);/gi, (m, name: string) => {
      if (ENTITIES[name] !== undefined) return ENTITIES[name];
      if (name.startsWith('#')) return String.fromCharCode(Number(name.slice(1)));
      return m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

/** Visible text of an HTML fragment, one entry per element, comments removed. */
function textLines(html: string): string[] {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/<[^>]+>/)
    .map(decode)
    .filter((line) => line !== '');
}

/** Text of the first element whose class attribute contains all the given classes. */
function cell(html: string, classes: string): string | null {
  return cells(html, classes)[0] ?? null;
}

function cells(html: string, classes: string): string[] {
  const wanted = classes.split(' ');
  const out: string[] = [];
  // The lookahead leaves the next "<" unconsumed, so nested elements are matched too.
  for (const m of html.matchAll(/<(?:div|span)\s+class="([^"]*)"[^>]*>([^<]*)(?=<)/g)) {
    const own = m[1].split(/\s+/);
    if (wanted.every((c) => own.includes(c))) out.push(decode(m[2]));
  }
  return out;
}

/** "1:07.86" or "54.32" → milliseconds. */
export function parseTime(text: string | null | undefined): number | null {
  const m = text?.trim().match(/^(?:(\d+):)?(\d{1,2})\.(\d{2})$/);
  if (!m) return null;
  return (Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000 + Number(m[3]) * 10;
}

const toInt = (text: string | null | undefined) => {
  const n = Number.parseInt(text ?? '', 10);
  return Number.isNaN(n) ? null : n;
};

/** Event ids (one per venue weekend) in a season calendar page. */
export function parseCalendar(html: string): string[] {
  const ids = [...html.matchAll(/class="table-row reset-padding"[^>]*\bid="(\d+)"/g)].map((m) => m[1]);
  return [...new Set(ids)];
}

/** Individual SL/GS/SG/DH races of an event page (training runs and team events are skipped). */
export function parseEvent(html: string): FisRace[] {
  const races: FisRace[] = [];
  for (const row of html.split('<div class="table-row reset-padding').slice(1)) {
    const raceId = row.match(/raceid=(\d+)/)?.[1];
    if (!raceId) continue;
    const lines = textLines(row);
    const d = lines.findIndex((l) => DISCIPLINES[l] !== undefined);
    if (d < 0) continue;
    // After the discipline come the category (WC, WSC, TRA...) and the gender,
    // sometimes after the venue name (events with several venues).
    const c = lines.findIndex((l, i) => i > d && /^[A-Z]{2,4}$/.test(l) && /^[MWA]$/.test(lines[i + 1] ?? ''));
    if (c < 0) continue;
    const category = lines[c];
    const gender = lines[c + 1];
    if (gender !== 'M' && gender !== 'W') continue;
    const titles = [...row.matchAll(/title="([^"]+)"/g)].map((m) => m[1]);
    // The row repeats the start of the first run and, for two-run races, shows the second.
    const starts = [...new Set([...row.matchAll(/data-iso-date="([^"]+)"/g)].map((m) => m[1]))];
    const runStatuses = lines.filter((l) => /results$|^Scheduled$|^Start list$|^Cancelled$/i.test(l));
    races.push({
      raceId,
      date: row.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? null,
      start: starts[0] ?? null,
      run2Start: starts.find((x) => Date.parse(x) > Date.parse(starts[0])) ?? null,
      discipline: DISCIPLINES[lines[d]],
      gender: gender === 'W' ? 'F' : 'M',
      category,
      cancelled: titles.includes('Cancelled'),
      official: runStatuses.length > 0 && runStatuses.every((s) => s === 'Official results'),
    });
  }
  return races;
}

function sectionStatus(heading: string | null): FisStatus {
  if (!heading) return 'OK';
  const h = heading.toLowerCase();
  if (h.includes('did not qualify')) return 'DNQ_RUN2';
  if (h.includes('disqualified')) return 'DSQ';
  if (h.includes('did not start') || h.includes('not permitted')) return 'DNS';
  return 'DNF';
}

/** "PINHEIRO BRAATHEN Lucas" → surname "PINHEIRO BRAATHEN", first name "Lucas". */
export function splitFisName(name: string): { lastName: string; firstName: string } {
  const words = name.trim().split(/\s+/);
  const firstLower = words.findIndex((w) => /\p{Ll}/u.test(w));
  const cut = firstLower <= 0 ? words.length : firstLower;
  return { lastName: words.slice(0, cut).join(' '), firstName: words.slice(cut).join(' ') };
}

/**
 * Athletes of a race page: the start list before the race, the results after it.
 * Results rows below a heading such as "Did not finish 1st run" get that status.
 */
export function parseRaceTable(html: string): FisEntry[] {
  const pieces = [
    ...[...html.matchAll(/<div class="g-xs-24 bold">([^<]+)<\/div>/g)].map((m) => ({
      at: m.index ?? 0,
      heading: decode(m[1]),
    })),
    ...[...html.matchAll(/<a class="table-row"[^>]*competitorid=(\d+)[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({
      at: m.index ?? 0,
      competitorId: m[1],
      row: m[2],
    })),
  ].sort((a, b) => a.at - b.at);

  const entries: FisEntry[] = [];
  let heading: string | null = null;
  for (const piece of pieces) {
    if ('heading' in piece) {
      heading = piece.heading;
      continue;
    }
    const { row, competitorId } = piece;
    const status = sectionStatus(heading);
    const runs = cells(row, 'justify-right bold hidden-xs').map(parseTime);
    const { lastName, firstName } = splitFisName(cell(row, 'athlete-name') ?? '');
    entries.push({
      competitorId,
      fisCode: cell(row, 'hidden-xs justify-right gray') ?? '',
      bib: toInt(cell(row, 'justify-center hidden-sm-down gray')),
      rank: status === 'OK' ? toInt(cell(row, 'justify-right pr-1 bold')) : null,
      status,
      lastName,
      firstName,
      nation: cell(row, 'country__name-short') ?? '',
      birthYear: toInt(cell(row, 'hidden-sm-down justify-left')),
      run1Ms: runs[0] ?? null,
      run2Ms: runs[1] ?? null,
      totalMs: parseTime(cell(row, 'justify-right blue bold')),
    });
  }
  return entries;
}

/** True when the page shows results (finish times), false for a start list. */
export const hasResults = (entries: FisEntry[]) => entries.some((e) => e.totalMs !== null || e.run1Ms !== null);

/** World Cup overall points by season code (e.g. 2026 = season 2025/26), from the athlete "cups" page. */
export function parseCupPoints(html: string): Map<number, number> {
  const points = new Map<number, number>();
  // A page showing another cup (Europa Cup, Far East Cup...) means no World Cup points.
  const selectedCup = html.match(/<option value="([A-Z]+)" selected/)?.[1];
  if (selectedCup !== undefined && selectedCup !== 'WC') return points;
  const lines = textLines(html);
  for (let i = 0; i < lines.length - 2; i++) {
    if (/^\d{4}$/.test(lines[i]) && lines[i + 1] === 'Overall') {
      const value = toInt(lines[i + 3]);
      if (value !== null && !points.has(Number(lines[i]))) points.set(Number(lines[i]), value);
    }
  }
  return points;
}

// --- Athlete biography (SPEC 5b, A2) -----------------------------------------

export interface FisBiography {
  /** YYYY-MM-DD. */
  birthDate: string | null;
  /** Ski brand, e.g. "Van Deer". */
  skis: string | null;
}

/** Birth date and ski brand from the athlete page (missing data come back null). */
export function parseBiography(html: string): FisBiography {
  const lines = textLines(html);
  const after = (label: string) => {
    const i = lines.indexOf(label);
    const value = i === -1 ? undefined : lines[i + 1];
    // Empty fields show placeholder symbols: keep only real words.
    return value && /[A-Za-z0-9]/.test(value) && !lines.includes(value + ':') ? value : null;
  };
  const date = after('Birthdate')?.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  const skis = after('Skis');
  return {
    birthDate: date ? `${date[3]}-${date[2]}-${date[1]}` : null,
    skis: skis && skis !== 'Boots' ? skis : null,
  };
}

export interface FisPodiums {
  first: number;
  second: number;
  third: number;
}

/**
 * Individual podiums of the category shown on the "podiums" page (WC, WSC or OWG),
 * added up over all seasons. Null when the page shows another category.
 */
export function parsePodiums(html: string, category: 'WC' | 'WSC' | 'OWG'): FisPodiums | null {
  const selected = html.match(/<option value="([A-Z]+)" selected/)?.[1];
  if (selected !== undefined && selected !== category) return null;
  const lines = textLines(html);
  const start = lines.indexOf('Podiums', lines.indexOf('Position 3'));
  const total: FisPodiums = { first: 0, second: 0, third: 0 };
  if (start === -1) return total;
  for (let i = start + 1; i + 4 < lines.length && /^\d{4}$/.test(lines[i]); i += 5) {
    total.first += toInt(lines[i + 1]) ?? 0;
    total.second += toInt(lines[i + 2]) ?? 0;
    total.third += toInt(lines[i + 3]) ?? 0;
  }
  return total;
}

export interface FisCupHistory {
  /** First season (e.g. 2008 = 2007/08) with a World Cup ranking. */
  firstSeason: number | null;
  /** Crystal globes: first places in the overall and discipline standings. */
  globes: number;
}

const GLOBE_STANDINGS = ['Overall', 'Downhill', 'Super G', 'Giant Slalom', 'Slalom', 'Alpine Combined'];

/**
 * World Cup history from the athlete "cups" page (cupcode=WC). Globes are counted
 * only for finished seasons: a leader of the season in progress has not won yet.
 */
export function parseCupHistory(html: string, seasonInProgress: number | null = null): FisCupHistory {
  const selected = html.match(/<option value="([A-Z]+)" selected/)?.[1];
  if (selected !== undefined && selected !== 'WC') return { firstSeason: null, globes: 0 };
  const lines = textLines(html);
  let firstSeason: number | null = null;
  let globes = 0;
  let season: number | null = null;
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^\d{4}$/.test(lines[i]) && lines[i + 1] === 'Overall') season = Number(lines[i]);
    if (season === null || !GLOBE_STANDINGS.includes(lines[i])) continue;
    const rank = lines[i + 1];
    if (/^\d+$/.test(rank)) {
      if (firstSeason === null || season < firstSeason) firstSeason = season;
      if (rank === '1' && (seasonInProgress === null || season < seasonInProgress)) globes++;
    }
  }
  return { firstSeason, globes };
}

/** A World Cup standing: overall (ALL) or one discipline. */
export type CupStandingCode = 'ALL' | FisDiscipline;
export const CUP_STANDING_CODES: CupStandingCode[] = ['ALL', 'DH', 'SG', 'GS', 'SL'];

export interface FisCupStandingRow {
  competitorId: string;
  lastName: string;
  firstName: string;
  nation: string;
  /** Rank and points in each standing the athlete is in (missing = no points there). */
  standings: Partial<Record<CupStandingCode, { rank: number; points: number }>>;
}

/**
 * The World Cup standings page of one gender (cup-standings.html, discipline "ALL"): one
 * row per athlete with points, with the overall and every discipline side by side.
 * Other codes (e.g. AC, the alpine combined) are left out.
 */
export function parseCupStandings(html: string): FisCupStandingRow[] {
  const rows: FisCupStandingRow[] = [];
  for (const chunk of html.split(/class="table-row/).slice(1)) {
    const id = chunk.match(/competitorid=(\d+)/)?.[1];
    const name = chunk.match(/justify-left bold[^"]*">([\s\S]*?)<\/div>/)?.[1];
    const nation = chunk.match(/country__name-short">([A-Z]{3})</)?.[1];
    if (!id || !name || !nation) continue;
    const { lastName, firstName } = splitFisName(decode(name.replace(/<[^>]+>/g, ' ')));
    const standings: FisCupStandingRow['standings'] = {};
    const block = /hidden-sm-up justify-left">([A-Z]+)<\/div>[\s\S]*?justify-right[^"]*">([^<]*)<\/div>[\s\S]*?justify-right[^"]*">([^<]*)<\/div>/g;
    for (const m of chunk.matchAll(block)) {
      const code = m[1] as CupStandingCode;
      const rank = Number(decode(m[2]));
      const points = Number(decode(m[3]));
      if (!CUP_STANDING_CODES.includes(code) || !(rank > 0) || !Number.isFinite(points)) continue;
      standings[code] ??= { rank, points };
    }
    if (Object.keys(standings).length > 0) rows.push({ competitorId: id, lastName, firstName, nation, standings });
  }
  return rows;
}

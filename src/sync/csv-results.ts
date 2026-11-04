// Results typed or pasted by the admin as CSV: the fallback when the FIS pages
// cannot be read (SPEC 5.8). Accepts commas, semicolons or tabs (copy from a
// spreadsheet), headers in Italian or English, athletes by FIS code or by name.

import type { FisEntry, FisStatus } from '@/fis/parse';

import { nameKeys } from './match';
import { toResultRows, type ResultRow } from './results';

export interface CsvAthlete {
  id: number;
  first_name: string;
  last_name: string;
  nation: string;
  fis_code: string | null;
}

export interface CsvResultRow extends Omit<ResultRow, 'competitorId'> {
  athlete_id: number;
}

/** A problem on a line of the text (1 = header). */
export interface CsvProblem {
  line: number;
  code: 'no_header' | 'no_athlete_column' | 'unknown_athlete' | 'ambiguous_athlete' | 'duplicate' | 'bad_status' | 'bad_rank' | 'bad_time' | 'no_rows';
  text: string;
}

type Column = 'rank' | 'bib' | 'fis' | 'name' | 'nation' | 'status' | 'run1' | 'run2' | 'total';

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

const ALIASES: Record<Column, string[]> = {
  rank: ['pos', 'posizione', 'rank', 'rk', 'piazzamento', 'classifica'],
  bib: ['pettorale', 'pett', 'bib'],
  fis: ['codice', 'codicefis', 'fis', 'fiscode', 'fiscodice', 'code'],
  name: ['atleta', 'nome', 'name', 'cognomenome', 'nomecognome', 'athlete'],
  nation: ['nazione', 'naz', 'nation', 'nsa', 'paese'],
  status: ['stato', 'status'],
  run1: ['manche1', '1manche', '1amanche', 'primamanche', 'run1', 'm1'],
  run2: ['manche2', '2manche', '2amanche', 'secondamanche', 'run2', 'm2'],
  total: ['totale', 'tempo', 'tempototale', 'total', 'time'],
};

function columnOf(header: string): Column | null {
  const key = normalize(header);
  for (const [column, names] of Object.entries(ALIASES) as [Column, string[]][]) {
    if (names.includes(key)) return column;
  }
  return null;
}

/** "DNF2" → DNF, "DQ" → DSQ, "" → OK. Null when unknown. */
function statusOf(text: string): FisStatus | null {
  const s = text.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (s === '' || s === 'OK') return 'OK';
  if (s.startsWith('DNF')) return 'DNF';
  if (s.startsWith('DNS')) return 'DNS';
  if (s.startsWith('DSQ') || s.startsWith('DQ')) return 'DSQ';
  if (s.startsWith('DNQ')) return 'DNQ_RUN2';
  return null;
}

/** "1:02.34", "1:02,34", "58.12" → milliseconds; "" → null; undefined when not a time. */
function timeOf(text: string | undefined): number | null | undefined {
  const t = (text ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const m = t.match(/^(?:(\d+):)?(\d{1,2})\.(\d{1,2})$/);
  if (!m) return undefined;
  const hundredths = Number(m[3].padEnd(2, '0'));
  return (Number(m[1] ?? 0) * 60 + Number(m[2])) * 1000 + hundredths * 10;
}

export function parseResultsCsv(
  text: string,
  athletes: CsvAthlete[],
  twoRuns: boolean,
): { rows: CsvResultRow[]; problems: CsvProblem[] } {
  const lines = text
    .split(/\r?\n/)
    .map((content, i) => ({ content, line: i + 1 }))
    .filter((l) => l.content.trim() !== '');
  const problems: CsvProblem[] = [];
  if (lines.length === 0) return { rows: [], problems: [{ line: 1, code: 'no_rows', text: '' }] };

  const first = lines[0].content;
  const separator = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  const split = (line: string) => line.split(separator).map((c) => c.trim().replace(/^"(.*)"$/, '$1'));

  const columns = split(first).map(columnOf);
  if (!columns.includes('rank') && !columns.includes('status')) {
    return { rows: [], problems: [{ line: lines[0].line, code: 'no_header', text: first }] };
  }
  if (!columns.includes('fis') && !columns.includes('name')) {
    return { rows: [], problems: [{ line: lines[0].line, code: 'no_athlete_column', text: first }] };
  }

  const byCode = new Map(athletes.filter((a) => a.fis_code).map((a) => [a.fis_code!, a]));
  const keysOf = new Map(athletes.map((a) => [a.id, nameKeys(a.first_name, a.last_name)]));

  const entries: FisEntry[] = [];
  const seen = new Set<number>();
  for (const { content, line } of lines.slice(1)) {
    const cells = split(content);
    const cell = (c: Column) => {
      const i = columns.indexOf(c);
      return i === -1 ? '' : (cells[i] ?? '');
    };

    // Athlete: FIS code first, then name (any word order, accents optional) and nation.
    const code = cell('fis').replace(/\D/g, '');
    let athlete = code ? byCode.get(code) : undefined;
    if (!athlete && cell('name')) {
      const keys = nameKeys(cell('name'), '');
      const nation = cell('nation').toUpperCase();
      const sameNation = (a: CsvAthlete) => !nation || a.nation === nation;
      let found = athletes.filter((a) => sameNation(a) && keysOf.get(a.id)!.some((k) => keys.includes(k)));
      if (found.length === 0) {
        // Only part of the name (e.g. the surname): every word must be in one athlete's name.
        const words = keys.map((k) => k.split(' '));
        found = athletes.filter(
          (a) =>
            sameNation(a) &&
            keysOf.get(a.id)!.some((k) => words.some((ws) => ws.every((w) => k.split(' ').includes(w)))),
        );
      }
      if (found.length > 1) {
        problems.push({ line, code: 'ambiguous_athlete', text: content });
        continue;
      }
      athlete = found[0];
    }
    if (!athlete) {
      problems.push({ line, code: 'unknown_athlete', text: content });
      continue;
    }
    if (seen.has(athlete.id)) {
      problems.push({ line, code: 'duplicate', text: content });
      continue;
    }

    // Status: its own column, or written in the rank column ("DNF").
    const rankText = cell('rank');
    const rankIsNumber = /^\d+\.?$/.test(rankText);
    const status = statusOf(cell('status') || (rankIsNumber ? '' : rankText));
    if (status === null) {
      problems.push({ line, code: 'bad_status', text: content });
      continue;
    }
    const rank = rankIsNumber ? parseInt(rankText, 10) : null;
    if (status === 'OK' && (rank === null || rank < 1)) {
      problems.push({ line, code: 'bad_rank', text: content });
      continue;
    }
    const [run1, run2, total] = [timeOf(cell('run1')), timeOf(cell('run2')), timeOf(cell('total'))];
    if (run1 === undefined || run2 === undefined || total === undefined) {
      problems.push({ line, code: 'bad_time', text: content });
      continue;
    }
    const bib = parseInt(cell('bib'), 10);
    seen.add(athlete.id);
    entries.push({
      competitorId: String(athlete.id),
      fisCode: athlete.fis_code ?? '',
      bib: Number.isNaN(bib) ? null : bib,
      rank: status === 'OK' ? rank : null,
      status,
      lastName: athlete.last_name,
      firstName: athlete.first_name,
      nation: athlete.nation,
      birthYear: null,
      run1Ms: run1,
      run2Ms: run2,
      // Without a total column, two-run races add up the runs.
      totalMs: total ?? (twoRuns && run1 !== null && run2 !== null ? run1 + run2 : status === 'OK' && !twoRuns ? run1 : null),
    });
  }

  if (entries.length === 0 && problems.length === 0) problems.push({ line: 1, code: 'no_rows', text: '' });
  const rows = toResultRows(entries, twoRuns).map(({ competitorId, ...r }) => ({ ...r, athlete_id: Number(competitorId) }));
  return { rows, problems };
}

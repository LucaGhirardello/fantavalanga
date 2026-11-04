import { describe, expect, it } from 'vitest';

import { parseResultsCsv, type CsvAthlete } from './csv-results';

const athletes: CsvAthlete[] = [
  { id: 1, first_name: 'Marco', last_name: 'Odermatt', nation: 'SUI', fis_code: '512182' },
  { id: 2, first_name: 'Henrik', last_name: 'Kristoffersen', nation: 'NOR', fis_code: '422304' },
  { id: 3, first_name: 'Cornelia', last_name: 'Öhlund', nation: 'SWE', fis_code: null },
  { id: 4, first_name: 'Lucas', last_name: 'Pinheiro Braathen', nation: 'BRA', fis_code: null },
  { id: 5, first_name: 'Alex', last_name: 'Vinatzer', nation: 'ITA', fis_code: null },
];

describe('parseResultsCsv', () => {
  it('reads a two-run race pasted from a spreadsheet (tabs, Italian headers)', () => {
    const text = [
      'Pos\tPettorale\tCodice FIS\tAtleta\tNazione\t1ª manche\t2ª manche\tTotale',
      '1\t3\t512182\tODERMATT Marco\tSUI\t1:02.10\t1:03,00\t2:05.10',
      '2\t7\t\tBRAATHEN Lucas Pinheiro\tBRA\t1:01.90\t1:03.40\t2:05.30',
      'DNF\t12\t\tVinatzer Alex\tITA\t1:03.00\t\t',
      'DNQ\t25\t422304\tKristoffersen Henrik\tNOR\t1:05.00\t\t',
    ].join('\n');
    const { rows, problems } = parseResultsCsv(text, athletes, true);
    expect(problems).toEqual([]);
    expect(rows).toEqual([
      { athlete_id: 1, bib: 3, rank: 1, status: 'OK', run1_rank: 2, run2_rank: 1, gap_to_winner_ms: 0 },
      { athlete_id: 4, bib: 7, rank: 2, status: 'OK', run1_rank: 1, run2_rank: 2, gap_to_winner_ms: 200 },
      { athlete_id: 5, bib: 12, rank: null, status: 'DNF', run1_rank: 3, run2_rank: null, gap_to_winner_ms: null },
      { athlete_id: 2, bib: 25, rank: null, status: 'DNQ_RUN2', run1_rank: 4, run2_rank: null, gap_to_winner_ms: null },
    ]);
  });

  it('reads a speed race with commas, a status column and names without accents', () => {
    const text = 'rank,bib,name,status,time\n1,5,Ohlund Cornelia,,1:30.00\n,9,Marco Odermatt,DSQ,';
    const { rows, problems } = parseResultsCsv(text, athletes, false);
    expect(problems).toEqual([]);
    expect(rows.map((r) => [r.athlete_id, r.rank, r.status, r.gap_to_winner_ms])).toEqual([
      [3, 1, 'OK', 0],
      [1, null, 'DSQ', null],
    ]);
  });

  it('computes the total from the two runs when there is no total column', () => {
    const text = 'pos;codice;manche1;manche2\n1;512182;50.00;51.00\n2;422304;50.50;51.00';
    const { rows } = parseResultsCsv(text, athletes, true);
    expect(rows[1].gap_to_winner_ms).toBe(500);
  });

  it('lists the lines with problems', () => {
    const text = 'pos;atleta\n1;Mario Rossi\nX;Odermatt\n2;Odermatt\n3;Marco Odermatt';
    const { problems } = parseResultsCsv(text, athletes, true);
    expect(problems.map((p) => [p.line, p.code])).toEqual([
      [2, 'unknown_athlete'],
      [3, 'bad_status'],
      [5, 'duplicate'],
    ]);
    expect(parseResultsCsv('foo;bar\n1;2', athletes, true).problems[0].code).toBe('no_header');
    expect(parseResultsCsv('pos;bib\n1;2', athletes, true).problems[0].code).toBe('no_athlete_column');
  });
});

/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { parseRaceTable } from '@/fis/parse';

import { toResultRows } from './results';

const html = readFileSync(new URL('../fis/fixtures/soelden-w-gs-results.html', import.meta.url), 'utf8');

describe('toResultRows (Sölden women GS, 24/10/2026)', () => {
  const entries = parseRaceTable(html);
  const rows = toResultRows(entries, true);
  const byName = (lastName: string) => rows[entries.findIndex((e) => e.lastName === lastName)];

  it('keeps rank, bib and status', () => {
    expect(byName('MOLTZAN')).toMatchObject({ rank: 1, bib: 6, status: 'OK', gap_to_winner_ms: 0 });
    expect(byName('OEHLUND')).toMatchObject({ rank: null, status: 'DNF', gap_to_winner_ms: null });
  });

  it('computes the gap to the winner', () => {
    expect(byName('COLTURI').gap_to_winner_ms).toBe(10);
  });

  it('computes run ranks from the run times', () => {
    // Colturi had the 2nd run time 1:06.78, faster than Moltzan's 1:06.96.
    expect(byName('COLTURI').run2_rank).toBeLessThan(byName('MOLTZAN').run2_rank!);
    expect(rows.filter((r) => r.run1_rank === 1).length).toBeGreaterThanOrEqual(1);
    // Did not qualify: has a first-run rank but no second run.
    expect(byName('OLIVIER')).toMatchObject({ status: 'DNQ_RUN2', run2_rank: null });
    expect(byName('OLIVIER').run1_rank).toBeGreaterThan(30);
  });

  it('leaves run ranks empty for one-run races', () => {
    expect(toResultRows(entries, false).every((r) => r.run1_rank === null && r.run2_rank === null)).toBe(true);
  });
});

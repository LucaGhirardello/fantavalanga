import { describe, expect, it } from 'vitest';

import type { FisCupStandingRow } from '@/fis/parse';

import { compareCupStandings, ourCupPoints, toStandingRows, type CupRace } from './wc-standings';

const race = (id: number, discipline: string, extra: Partial<CupRace> = {}): CupRace => ({
  id,
  discipline,
  gender: 'F',
  status: 'completed',
  is_finals: false,
  is_world_champs: false,
  results_official: true,
  ...extra,
});

const fisRow = (competitorId: string, lastName: string, standings: FisCupStandingRow['standings']): FisCupStandingRow => ({
  competitorId,
  lastName,
  firstName: 'Anna',
  nation: 'ITA',
  standings,
});

describe('ourCupPoints', () => {
  const races = [race(1, 'SL'), race(2, 'GS'), race(3, 'GS', { is_world_champs: true }), race(4, 'SL', { gender: 'M' }), race(5, 'SL', { is_finals: true }), race(6, 'DH', { status: 'scheduled' })];
  const results = [
    { race_id: 1, athlete_id: 10, rank: 1, status: 'OK' },
    { race_id: 2, athlete_id: 10, rank: 3, status: 'OK' },
    { race_id: 3, athlete_id: 10, rank: 1, status: 'OK' },
    { race_id: 4, athlete_id: 10, rank: 1, status: 'OK' },
    { race_id: 5, athlete_id: 10, rank: 16, status: 'OK' },
    { race_id: 1, athlete_id: 11, rank: 2, status: 'OK' },
    { race_id: 2, athlete_id: 11, rank: null, status: 'DNF' },
    { race_id: 5, athlete_id: 11, rank: 15, status: 'OK' },
  ];
  const points = ourCupPoints(races, results, 'F');

  it('adds the World Cup points by discipline and overall', () => {
    expect(points.get(10)).toEqual({ ALL: 160, SL: 100, GS: 60 });
    expect(points.get(11)).toEqual({ ALL: 96, SL: 96 });
  });
});

describe('compareCupStandings', () => {
  const ids: Record<string, number> = { '1': 10, '2': 11 };
  const athleteOf = (c: string) => ids[c] ?? null;
  const ours = new Map([
    [10, { ALL: 160, SL: 100, GS: 60 }],
    [11, { ALL: 80, SL: 80 }],
  ]);

  it('is empty when FIS and our results agree', () => {
    const fis = [fisRow('1', 'ROSSI', { ALL: { rank: 1, points: 160 }, SL: { rank: 1, points: 100 }, GS: { rank: 1, points: 60 } }), fisRow('2', 'BIANCHI', { ALL: { rank: 2, points: 80 }, SL: { rank: 2, points: 80 } })];
    expect(compareCupStandings(fis, ours, athleteOf)).toEqual([]);
  });

  it('lists the differences, also athletes missing on either side', () => {
    const fis = [fisRow('1', 'ROSSI', { ALL: { rank: 1, points: 210 }, SL: { rank: 1, points: 150 }, GS: { rank: 1, points: 60 } }), fisRow('3', 'VERDI', { ALL: { rank: 3, points: 5 }, DH: { rank: 1, points: 5 } })];
    expect(compareCupStandings(fis, ours, athleteOf)).toEqual([
      'ROSSI Anna ALL: FIS 210, ours 160',
      'ROSSI Anna SL: FIS 150, ours 100',
      'VERDI Anna ALL: FIS 5, ours 0',
      'VERDI Anna DH: FIS 5, ours 0',
      'athlete 11: 80 points in our results, not in the FIS standings',
    ]);
  });
});

describe('toStandingRows', () => {
  it('gives one row per standing, names as in the app', () => {
    const rows = toStandingRows([fisRow('1', 'DELLA MEA', { ALL: { rank: 4, points: 50 }, SL: { rank: 2, points: 50 } })], '2026/27', 'F', () => 7);
    expect(rows).toEqual([
      { season: '2026/27', gender: 'F', discipline: 'ALL', rank: 4, points: 50, fis_competitor_id: '1', athlete_id: 7, first_name: 'Anna', last_name: 'Della Mea', nation: 'ITA' },
      { season: '2026/27', gender: 'F', discipline: 'SL', rank: 2, points: 50, fis_competitor_id: '1', athlete_id: 7, first_name: 'Anna', last_name: 'Della Mea', nation: 'ITA' },
    ]);
  });
});

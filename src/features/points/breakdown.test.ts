import { describe, expect, it } from 'vitest';

import { buildRounds, type PointsInput } from './breakdown';

const base = (points: number) => [{ code: 'BASE', points }];

const input: PointsInput = {
  rounds: [
    { id: 10, number: 1 },
    { id: 11, number: 2 },
    { id: 12, number: 3 },
  ],
  races: [
    { id: 1, round_id: 10, race_date: '2026-10-24', label: 'Sölden GS F', results_official: true },
    { id: 2, round_id: 10, race_date: '2026-10-25', label: 'Sölden GS M', results_official: true },
    { id: 3, round_id: 11, race_date: '2026-11-15', label: 'Levi SL F', results_official: false },
    { id: 4, round_id: 11, race_date: '2026-11-16', label: 'Levi SL F 2', results_official: true },
  ],
  members: [
    { athlete_id: 100, name: 'A', from_round: 10, to_round: null },
    { athlete_id: 101, name: 'B', from_round: 10, to_round: 11 },
    { athlete_id: 102, name: 'C', from_round: 11, to_round: null },
  ],
  teamRounds: [
    { round_id: 10, captain_id: 101, points: 160 },
    { round_id: 11, captain_id: 101, points: 215 },
    // Saved lineup for a round not played yet: not shown.
    { round_id: 12, captain_id: 100, points: 0 },
  ],
  scores: [
    { race_id: 1, athlete_id: 100, total: 40, breakdown: base(40), status: 'OK', rank: 6 },
    { race_id: 2, athlete_id: 101, total: 60, breakdown: base(60), status: 'OK', rank: 3 },
    { race_id: 3, athlete_id: 102, total: 100, breakdown: base(100), status: 'OK', rank: 1 },
    { race_id: 4, athlete_id: 102, total: 110, breakdown: [...base(100), { code: 'DOMINATOR', points: 10 }], status: 'OK', rank: 1 },
    { race_id: 3, athlete_id: 100, total: -10, breakdown: [{ code: 'DNF', points: -10 }], status: 'DNF', rank: null },
  ],
};

describe('buildRounds', () => {
  const rounds = buildRounds(input);

  it('shows played rounds only, most recent first', () => {
    expect(rounds.map((r) => r.number)).toEqual([2, 1]);
    expect(rounds[0].provisional).toBe(true);
    expect(rounds[1].provisional).toBe(false);
  });

  it('doubles the captain', () => {
    const r1 = rounds[1];
    const b = r1.athletes.find((a) => a.athleteId === 101)!;
    expect(b).toMatchObject({ role: 'captain', doubled: true, points: 60, total: 120 });
    expect(r1.athletes.reduce((s, a) => s + a.total, 0)).toBe(160);
  });

  it('uses the lineup of the round, no ×2 when the captain is gone, and DOUBLE', () => {
    const r2 = rounds[0];
    expect(r2.athletes.map((a) => a.athleteId).sort()).toEqual([100, 102]);
    const c = r2.athletes.find((a) => a.athleteId === 102)!;
    // Captain 101 is no longer in the team: nobody gets ×2 (no vice). Two wins: DOUBLE +15.
    expect(c).toMatchObject({ role: null, doubled: false, double: 15, points: 225, total: 225 });
    expect(c.races.map((r) => r.label)).toEqual(['Levi SL F', 'Levi SL F 2']);
    const a = r2.athletes.find((x) => x.athleteId === 100)!;
    expect(a.total).toBe(-10);
  });
});

describe('points labels (B5)', () => {
  it('sorts codes into colour families', async () => {
    const { labelKind } = await import('./breakdown');
    expect(labelKind('BASE', 60)).toBe('position');
    expect(labelKind('CAPTAIN', 60)).toBe('captain');
    expect(labelKind('COMEBACK', 10)).toBe('bonus');
    expect(labelKind('DNF', -10)).toBe('malus');
    expect(labelKind('SAMBA', 10)).toBe('jury');
  });

  it('keeps a race provisional until official and for 48 hours', async () => {
    const { isProvisional } = await import('./breakdown');
    expect(isProvisional('2026-11-15', false, '2026-11-30')).toBe(true);
    expect(isProvisional('2026-11-15', true, '2026-11-16')).toBe(true);
    expect(isProvisional('2026-11-15', true, '2026-11-17')).toBe(false);
  });
});

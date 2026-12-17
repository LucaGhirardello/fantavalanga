import { describe, expect, it } from 'vitest';

import {
  computeAthleteScores,
  computeTeamRounds,
  romeTenOClock,
  type DbRace,
  type DbResult,
  type SeasonData,
} from './season-scores';

// Athletes of the SPEC 3.10 example.
const ODERMATT = 1;
const FRANZONI = 2;
const OUTSIDER = 3;
const GOGGIA = 4;
const DELLA_MEA = 5;
const ZENERE = 6;
const RIVAL = 7;

const race = (id: number, round_id: number, race_date: string, discipline: string, country: string): DbRace => ({
  id,
  round_id,
  race_date,
  discipline,
  country,
  is_finals: false,
  status: 'completed',
});

const result = (race_id: number, athlete_id: number, fields: Partial<DbResult>): DbResult => ({
  race_id,
  athlete_id,
  bib: 10,
  rank: null,
  status: 'OK',
  run1_rank: null,
  run2_rank: null,
  gap_to_winner_ms: null,
  injury_dnf: false,
  ...fields,
});

function specWeek(): SeasonData {
  return {
    rounds: [
      { id: 10, number: 1 },
      { id: 20, number: 2 },
    ],
    races: [
      race(101, 10, '2026-12-28', 'DH', 'ITA'),
      race(102, 10, '2026-12-29', 'SG', 'ITA'),
      race(103, 10, '2026-12-28', 'GS', 'AUT'),
      race(104, 10, '2026-12-29', 'SL', 'AUT'),
    ],
    results: [
      result(101, FRANZONI, { rank: 1, gap_to_winner_ms: 0 }),
      result(101, ODERMATT, { rank: 2, gap_to_winner_ms: 300 }),
      result(101, OUTSIDER, { rank: 18, gap_to_winner_ms: 1900 }),
      result(102, ODERMATT, { rank: 1, gap_to_winner_ms: 0 }),
      result(102, RIVAL, { rank: 2, gap_to_winner_ms: 1100 }),
      result(102, OUTSIDER, { rank: 25, gap_to_winner_ms: 2500 }),
      result(102, FRANZONI, { status: 'DNF' }),
      result(103, ZENERE, { rank: 6, run1_rank: 7, run2_rank: 5 }),
      result(103, GOGGIA, { rank: 12, run1_rank: 10, run2_rank: 14 }),
      result(103, DELLA_MEA, { status: 'DNQ_RUN2', run1_rank: 35 }),
      result(104, DELLA_MEA, { rank: 8, run1_rank: 22, run2_rank: 3 }),
    ],
    athletes: [
      { id: ODERMATT, nation: 'SUI', had_wc_points_before: true },
      { id: FRANZONI, nation: 'ITA', had_wc_points_before: true },
      { id: OUTSIDER, nation: 'AUT', had_wc_points_before: true },
      { id: GOGGIA, nation: 'ITA', had_wc_points_before: true },
      { id: DELLA_MEA, nation: 'ITA', had_wc_points_before: true },
      { id: ZENERE, nation: 'ITA', had_wc_points_before: true },
      { id: RIVAL, nation: 'SUI', had_wc_points_before: true },
    ],
    jury: [],
    teams: [{ id: 1, first_round_id: 10 }],
    members: [ODERMATT, FRANZONI, OUTSIDER, GOGGIA, DELLA_MEA, ZENERE].map((athlete_id) => ({
      team_id: 1,
      athlete_id,
      from_round: 10,
      to_round: null,
    })),
    teamRounds: [{ team_id: 1, round_id: 10, captain_id: ODERMATT, vice_id: GOGGIA }],
  };
}

describe('season scoring from database rows', () => {
  it('reproduces the SPEC 3.10 example: 598 points', () => {
    const data = specWeek();
    const rows = computeTeamRounds(data, computeAthleteScores(data));
    expect(rows).toEqual([{ team_id: 1, round_id: 10, captain_id: ODERMATT, vice_id: null, points: 598 }]);
  });

  it('ignores races that are not completed', () => {
    const data = specWeek();
    data.races = data.races.map((r) => (r.id === 101 ? { ...r, status: 'cancelled' } : r));
    const scores = computeAthleteScores(data);
    expect(scores.some((s) => s.raceId === '101')).toBe(false);
  });

  it('gives FIRST_POINTS only in the first race a newcomer scores', () => {
    const data = specWeek();
    data.athletes = data.athletes.map((a) => (a.id === OUTSIDER ? { ...a, had_wc_points_before: false } : a));
    const codes = (raceId: string) =>
      computeAthleteScores(data)
        .filter((s) => s.raceId === raceId && s.athleteId === String(OUTSIDER))
        .flatMap((s) => s.breakdown.map((i) => i.code));
    expect(codes('101')).toContain('FIRST_POINTS');
    expect(codes('102')).not.toContain('FIRST_POINTS');
  });

  it('adds jury bonuses with their stored points', () => {
    const data = specWeek();
    data.jury = [{ race_id: 103, athlete_id: ZENERE, code: 'SAMBA', points: 10, created_at: '2026-12-28T18:00:00Z' }];
    const zenere = computeAthleteScores(data).find((s) => s.raceId === '103' && s.athleteId === String(ZENERE));
    expect(zenere?.total).toBe(50);
  });

  it('starts a team from its first round and follows lineup changes', () => {
    const data = specWeek();
    data.races.push(race(201, 20, '2027-01-05', 'GS', 'AUT'));
    data.results.push(result(201, ZENERE, { rank: 1, run1_rank: 1, run2_rank: 1, gap_to_winner_ms: 0 }));
    data.results.push(result(201, GOGGIA, { rank: 2, run1_rank: 2, run2_rank: 2, gap_to_winner_ms: 400 }));
    // Second team joins in round 2; team 1 sells Zenere before round 2.
    data.teams.push({ id: 2, first_round_id: 20 });
    data.members.push({ team_id: 2, athlete_id: ZENERE, from_round: 20, to_round: null });
    data.teamRounds.push({ team_id: 2, round_id: 20, captain_id: ZENERE, vice_id: null });
    data.members = data.members.map((m) => (m.team_id === 1 && m.athlete_id === ZENERE ? { ...m, to_round: 20 } : m));

    const rows = computeTeamRounds(data, computeAthleteScores(data));
    expect(rows.filter((r) => r.team_id === 2).map((r) => r.round_id)).toEqual([20]);
    // Team 1 in round 2: Goggia 80; captain Odermatt did not start and there is no vice-captain
    // (since 06/11/2026), so nobody is doubled: 80. Zenere is no longer in the team.
    expect(rows.find((r) => r.team_id === 1 && r.round_id === 20)).toMatchObject({ points: 80, captain_id: ODERMATT });
    // Team 2: captain Zenere wins with best second run, doubled: (100 + 10) × 2 = 220.
    expect(rows.find((r) => r.team_id === 2)?.points).toBe(220);
  });

  it('counts for a late team only the races after its own lock (late entry, 17/12/2026)', () => {
    const data = specWeek();
    // Late team: same lineup, joined round 1 after the 28/12 races had started.
    data.races = data.races.map((r) => ({ ...r, start_time: r.race_date === '2026-12-28' ? '2026-12-28T10:00:00Z' : '2026-12-29T10:00:00Z' }));
    data.teams.push({ id: 2, first_round_id: 10, late_lock_at: '2026-12-29T09:00:00Z' });
    data.members.push(...[ODERMATT, FRANZONI, OUTSIDER, GOGGIA, DELLA_MEA, ZENERE].map((athlete_id) => ({ team_id: 2, athlete_id, from_round: 10, to_round: null })));
    data.teamRounds.push({ team_id: 2, round_id: 10, captain_id: ODERMATT, vice_id: null });

    const scores = computeAthleteScores(data);
    const rows = computeTeamRounds(data, scores);
    expect(rows.find((r) => r.team_id === 1)?.points).toBe(598);
    // Team 2 only gets the 29/12 races (102 SG, 104 SL), captain Odermatt doubled.
    const onlyLater = computeTeamRounds(
      { ...data, races: data.races.filter((r) => r.race_date === '2026-12-29'), teams: [{ id: 2, first_round_id: 10 }] },
      scores.filter((s) => s.raceId === '102' || s.raceId === '104'),
    );
    expect(rows.find((r) => r.team_id === 2)?.points).toBe(onlyLater.find((r) => r.team_id === 2)?.points);
    expect(rows.find((r) => r.team_id === 2)!.points).toBeLessThan(598);
  });

  it('estimates 10:00 Italian time for a race without a start time', () => {
    expect(new Date(romeTenOClock('2026-12-18')).toISOString()).toBe('2026-12-18T09:00:00.000Z');
    expect(new Date(romeTenOClock('2026-10-24')).toISOString()).toBe('2026-10-24T08:00:00.000Z');
  });
});

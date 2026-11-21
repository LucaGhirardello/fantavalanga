import { describe, expect, it } from 'vitest';

import { computeAthleteScores, computeTeamRounds, type SeasonData } from './season-scores';

// L5 (lancio di dicembre): the import must recompute thousands of teams in seconds.
function bigSeason(teams: number, rounds: number): SeasonData {
  const data: SeasonData = { races: [], results: [], athletes: [], jury: [], rounds: [], teams: [], members: [], teamRounds: [] };
  for (let a = 1; a <= 300; a++) data.athletes.push({ id: a, nation: a % 5 === 0 ? 'ITA' : 'SUI', had_wc_points_before: true });
  let raceId = 1;
  for (let r = 1; r <= rounds; r++) {
    data.rounds.push({ id: 100 + r, number: r });
    for (let k = 0; k < 3; k++, raceId++) {
      data.races.push({ id: raceId, round_id: 100 + r, race_date: `2026-12-${String(r).padStart(2, '0')}`, discipline: 'GS', country: 'AUT', is_finals: false, status: 'completed' });
      for (let p = 1; p <= 40; p++) {
        const athlete = ((raceId * 7 + p * 13) % 300) + 1;
        data.results.push({ race_id: raceId, athlete_id: athlete, bib: p, rank: p, status: 'finished', run1_rank: p, run2_rank: p, gap_to_winner_ms: p * 100, injury_dnf: false });
      }
    }
  }
  for (let t = 1; t <= teams; t++) {
    data.teams.push({ id: t, first_round_id: 101 });
    for (let k = 0; k < 6; k++) data.members.push({ team_id: t, athlete_id: ((t * 11 + k * 37) % 300) + 1, from_round: 101, to_round: null });
    data.teamRounds.push({ team_id: t, round_id: 101, captain_id: ((t * 11) % 300) + 1, vice_id: null });
  }
  return data;
}

describe('computeTeamRounds at launch scale', () => {
  it('5,000 teams over 20 rounds in a few seconds', () => {
    const data = bigSeason(5000, 20);
    const scores = computeAthleteScores(data);
    const start = Date.now();
    const rows = computeTeamRounds(data, scores);
    const ms = Date.now() - start;
    expect(rows).toHaveLength(5000 * 20);
    expect(ms).toBeLessThan(5000);
  });

  it('only the rounds asked', () => {
    const data = bigSeason(50, 5);
    const scores = computeAthleteScores(data);
    const all = computeTeamRounds(data, scores);
    const recent = computeTeamRounds(data, scores, new Set([104, 105]));
    expect(recent).toHaveLength(50 * 2);
    // Same numbers as the full computation for those rounds (the captain carries over).
    expect(recent).toEqual(all.filter((r) => r.round_id >= 104));
  });
});

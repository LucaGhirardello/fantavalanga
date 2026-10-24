import { describe, expect, it } from 'vitest';

import { scoreRace } from './race';
import { makeRace, makeResult } from './test-helpers';
import { scoreAthleteWeek, scoreTeamRound } from './week';

// Mandatory test case from docs/SPEC.md section 3.10 (598 points).
describe('SPEC 3.10 example week', () => {
  const bormioDownhill = scoreRace(makeRace({ id: 'bormio-dh', discipline: 'DH', country: 'ITA' }), [
    makeResult('franzoni', { nation: 'ITA', rank: 1, gapToWinnerMs: 0 }),
    makeResult('odermatt', { nation: 'SUI', rank: 2, gapToWinnerMs: 300 }),
    makeResult('outsider', { rank: 18, gapToWinnerMs: 1900 }),
  ]);
  const bormioSuperG = scoreRace(makeRace({ id: 'bormio-sg', discipline: 'SG', country: 'ITA' }), [
    makeResult('odermatt', { nation: 'SUI', rank: 1, gapToWinnerMs: 0 }),
    makeResult('rival', { rank: 2, gapToWinnerMs: 1100 }),
    makeResult('outsider', { rank: 25, gapToWinnerMs: 2500 }),
    makeResult('franzoni', { nation: 'ITA', status: 'DNF' }),
  ]);
  const womenGiantSlalom = scoreRace(makeRace({ id: 'semmering-gs', discipline: 'GS' }), [
    makeResult('zenere', { nation: 'ITA', rank: 6, run1Rank: 7, run2Rank: 5 }),
    makeResult('goggia', { nation: 'ITA', rank: 12, run1Rank: 10, run2Rank: 14 }),
    makeResult('della-mea', { nation: 'ITA', status: 'DNQ_RUN2', run1Rank: 35 }),
  ]);
  const womenSlalom = scoreRace(makeRace({ id: 'semmering-sl', discipline: 'SL' }), [
    makeResult('della-mea', { nation: 'ITA', rank: 8, run1Rank: 22, run2Rank: 3 }),
  ]);

  const allScores = [...bormioDownhill, ...bormioSuperG, ...womenGiantSlalom, ...womenSlalom];
  const team = ['odermatt', 'franzoni', 'outsider', 'goggia', 'della-mea', 'zenere'];
  const weekScores = team.map((id) => scoreAthleteWeek(id, allScores));
  const round = scoreTeamRound({
    athleteIds: team,
    captainId: 'odermatt',
    viceId: 'goggia',
    weekScores,
    extraTransfers: 0,
  });
  const pointsOf = (id: string) => round.athletes.find((a) => a.athleteId === id)!.total;

  it('scores each athlete as in the SPEC table', () => {
    expect(pointsOf('odermatt')).toBe(380);
    expect(pointsOf('franzoni')).toBe(100);
    expect(pointsOf('outsider')).toBe(19);
    expect(pointsOf('goggia')).toBe(22);
    expect(pointsOf('della-mea')).toBe(37);
    expect(pointsOf('zenere')).toBe(40);
  });

  it('totals 598 points', () => {
    expect(round.total).toBe(598);
  });

  it('awards the expected bonuses and maluses', () => {
    const codes = (id: string) =>
      allScores.filter((s) => s.athleteId === id).flatMap((s) => s.breakdown.map((i) => i.code));
    expect(codes('odermatt')).toEqual(['BASE', 'BASE', 'DOMINATOR']);
    expect(codes('franzoni')).toEqual(['BASE', 'HOME_HERO', 'DNF']);
    expect(codes('della-mea')).toEqual(['DNQ_RUN2', 'BASE', 'COMEBACK']);
  });
});

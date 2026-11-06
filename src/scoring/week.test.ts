import { describe, expect, it } from 'vitest';

import { scoreRace } from './race';
import { makeRace, makeResult } from './test-helpers';
import { scoreAthleteWeek, scoreTeamRound } from './week';

describe('scoreAthleteWeek', () => {
  it('adds DOUBLE for two wins in the same week', () => {
    const scores = [
      ...scoreRace(makeRace({ id: 'r1' }), [makeResult('a', { rank: 1 })]),
      ...scoreRace(makeRace({ id: 'r2' }), [makeResult('a', { rank: 1 })]),
    ];
    const week = scoreAthleteWeek('a', scores);
    expect(week.double).toBe(15);
    expect(week.total).toBe(215);
  });

  it('marks an athlete with only DNS as not started', () => {
    const scores = scoreRace(makeRace(), [makeResult('a', { status: 'DNS' })]);
    expect(scoreAthleteWeek('a', scores).started).toBe(false);
    expect(scoreAthleteWeek('b', scores).started).toBe(false);
  });
});

describe('scoreTeamRound', () => {
  const scores = scoreRace(makeRace(), [
    makeResult('captain', { status: 'DNS' }),
    makeResult('vice', { rank: 5 }),
    makeResult('other', { rank: 10 }),
  ]);
  const weekScores = ['captain', 'vice', 'other'].map((id) => scoreAthleteWeek(id, scores));

  it('doubles nobody when the captain does not start (no vice-captain)', () => {
    const round = scoreTeamRound({
      athleteIds: ['captain', 'vice', 'other'],
      captainId: 'captain',
      weekScores,
    });
    expect(round.doubledAthleteId).toBeNull();
    expect(round.total).toBe(45 + 26);
  });

  it('doubles the captain, malus included, when the captain starts', () => {
    const dnf = scoreRace(makeRace(), [makeResult('captain', { status: 'DNF' })]);
    const round = scoreTeamRound({
      athleteIds: ['captain'],
      captainId: 'captain',
      weekScores: [scoreAthleteWeek('captain', dnf)],
    });
    expect(round.doubledAthleteId).toBe('captain');
    expect(round.total).toBe(-20);
  });
});

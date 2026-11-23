import { describe, expect, it } from 'vitest';

import type { AthleteRoundView, RoundView } from '@/features/points/breakdown';

import { buildStory } from './build-story';

const athlete = (athleteId: number, name: string, total: number, extra: Partial<AthleteRoundView> = {}): AthleteRoundView => ({
  athleteId,
  name,
  role: null,
  doubled: false,
  points: total,
  total,
  double: 0,
  started: true,
  races: [],
  ...extra,
});

const round: RoundView = {
  roundId: 2,
  number: 2,
  points: 362,
  provisional: false,
  from: '2026-11-14',
  to: '2026-11-15',
  races: [],
  athletes: [
    athlete(1, 'Marco Odermatt', 220, {
      doubled: true,
      role: 'captain',
      races: [{ raceId: 4, label: 'Levi', rank: 1, status: 'OK', total: 110, items: [{ code: 'BASE', points: 100 }, { code: 'SHOEY', points: 15 }], provisional: false }],
    }),
    athlete(4, 'Sofia Goggia', 32, {
      races: [{ raceId: 3, label: 'Levi', rank: 12, status: 'OK', total: 32, items: [{ code: 'SAMBA', points: 10 }, { code: 'COMEBACK', points: 10 }], provisional: false }],
    }),
    athlete(2, 'Giovanni Franzoni', -10),
    athlete(9, 'Federica Brignone', 0, { started: false }),
  ],
};

describe('buildStory', () => {
  const leagues = [
    { name: 'Amici della neve', rank: 2, members: 6 },
    { name: 'Nuova', rank: null, members: 1 },
  ];
  const slides = buildStory({ round, rank: 12, teams: 340, leagues, flopLines: 4 });

  it('goes total, hero, flop, jury bonus, leagues, share', () => {
    expect(slides.map((s) => s.kind)).toEqual(['total', 'hero', 'flop', 'jury', 'leagues', 'share']);
  });
  it('the hero is the best total, with the captain doubling', () => {
    expect(slides[1]).toMatchObject({ name: 'Marco Odermatt', points: 220, captain: true });
  });
  it('the flop is the worst of those who raced', () => {
    expect(slides[2]).toMatchObject({ name: 'Giovanni Franzoni', points: -10 });
  });
  it('the craziest jury bonus is the biggest one (automatic bonuses do not count)', () => {
    expect(slides[3]).toMatchObject({ code: 'SHOEY', points: 15, name: 'Marco Odermatt' });
  });
  it('lists only leagues with a position', () => {
    expect(slides[4]).toEqual({ kind: 'leagues', leagues: [leagues[0]] });
  });
  it('skips what is not there', () => {
    const quiet: RoundView = { ...round, points: 0, athletes: [athlete(9, 'Federica Brignone', 0, { started: false })] };
    expect(buildStory({ round: quiet, rank: null, teams: null, leagues: [], flopLines: 4 }).map((s) => s.kind)).toEqual(['total', 'share']);
  });
});

import { describe, expect, it } from 'vitest';

import type { ListedAthlete } from '@/features/athletes/filter';

import { makeTeam, seeded, TEAM_STYLES } from './make-team';
import { lineupProblems } from './rules';

// A price list like the real one: some stars, many cheap athletes, Italians among them.
const athletes: ListedAthlete[] = Array.from({ length: 120 }, (_, i) => ({
  id: i + 1,
  first_name: `N${i}`,
  last_name: `S${i}`,
  gender: i % 2 === 0 ? 'F' : 'M',
  nation: i % 5 === 0 ? 'ITA' : 'SUI',
  disciplines: ['GS'],
  price: Math.max(5, 35 - Math.floor(i / 4)),
  popularity: 10000 - i * 50,
}));

describe('makeTeam', () => {
  it.each(TEAM_STYLES)('always gives a valid team (%s)', (style) => {
    for (let seed = 1; seed <= 5; seed++) {
      const team = makeTeam(athletes, style, new Map(), seeded(seed), 400);
      expect(team).not.toBeNull();
      expect(lineupProblems(team!, team![0].id)).toEqual([]);
    }
  });

  it('fills the Italy style with Italians', () => {
    const team = makeTeam(athletes, 'italy', new Map(), seeded(7), 400)!;
    expect(team.filter((a) => a.nation === 'ITA').length).toBe(6);
  });

  it('puts big names and outsiders together in the gamble style', () => {
    const team = makeTeam(athletes, 'gamble', new Map(), seeded(3), 400)!;
    const prices = team.map((a) => a.price).sort((a, b) => b - a);
    expect(prices[0] - prices[5]).toBeGreaterThanOrEqual(15);
  });

  it('gives up when there are not enough athletes', () => {
    expect(makeTeam(athletes.slice(0, 4), 'balanced')).toBeNull();
  });
});

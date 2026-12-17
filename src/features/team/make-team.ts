// "Fammi una squadra" (SPEC 5b, A5): a random team in one of three styles that
// always respects the rules (3 + 3, at most 100 credits).

import { inPriceList, type AthleteStats, type ListedAthlete } from '@/features/athletes/filter';
import { BUDGET, PER_GENDER } from '@/features/team/rules';

export type TeamStyle = 'balanced' | 'italy' | 'gamble';
export const TEAM_STYLES: readonly TeamStyle[] = ['balanced', 'italy', 'gamble'];

type Rng = () => number;

const pickRandom = <T>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];

/** How much a style likes a team: higher is better. */
function score(team: ListedAthlete[], style: TeamStyle, stats: Map<number, AthleteStats>): number {
  const spent = team.reduce((s, a) => s + a.price, 0);
  const points = team.reduce((s, a) => s + (stats.get(a.id)?.points ?? 0), 0);
  const fame = team.reduce((s, a) => s + Math.log10(1 + a.popularity), 0);
  const italians = team.filter((a) => a.nation === 'ITA').length;
  // Using the budget well always helps.
  const base = spent + fame * 4 + points / 20;
  switch (style) {
    case 'italy':
      return base + italians * 60;
    case 'gamble': {
      // Two big names and cheap outsiders: reward the gap between dearest and cheapest.
      const prices = team.map((a) => a.price).sort((x, y) => y - x);
      return spent + (prices[0] + prices[1]) * 2 - (prices[4] + prices[5]) * 2;
    }
    default: {
      // No athlete too far from the average price.
      const avg = spent / team.length;
      const spread = team.reduce((s, a) => s + Math.abs(a.price - avg), 0);
      return base - spread;
    }
  }
}

/**
 * Builds a team by trying many random ones and keeping the best for the style.
 * `rng` makes it repeatable in tests. Returns null when no valid team exists.
 */
export function makeTeam(
  athletes: ListedAthlete[],
  style: TeamStyle,
  stats: Map<number, AthleteStats> = new Map(),
  rng: Rng = Math.random,
  tries = 1500,
  /** Three athletes of one gender already chosen: only the other gender is drawn, within the budget left. */
  keep: ListedAthlete[] = [],
  /** 100, or more for a team with extra snowflakes (23/11/2026). */
  budget = BUDGET,
): ListedAthlete[] | null {
  const kept = keep.length === PER_GENDER && keep.every((a) => a.gender === keep[0].gender) ? keep : [];
  const pool = (gender: string) => {
    const all = athletes.filter((a) => a.gender === gender && inPriceList(a)).sort((a, b) => b.popularity - a.popularity);
    if (style === 'italy') {
      const ita = all.filter((a) => a.nation === 'ITA');
      // Not enough Italians: the others make up the numbers.
      return ita.length >= PER_GENDER + 2 ? ita : [...ita, ...all.filter((a) => a.nation !== 'ITA').slice(0, 20)];
    }
    if (style === 'gamble') return all.slice(0, 120);
    return all.slice(0, 50);
  };
  const women = pool('F');
  const men = pool('M');
  if (women.length < PER_GENDER || men.length < PER_GENDER) return null;

  let best: ListedAthlete[] | null = null;
  let bestScore = -Infinity;
  for (let i = 0; i < tries; i++) {
    const team: ListedAthlete[] = [];
    for (const group of [women, men]) {
      if (kept.length && group[0]?.gender === kept[0].gender) {
        team.push(...kept);
        continue;
      }
      const chosen = new Set<number>();
      while (chosen.size < PER_GENDER) chosen.add(pickRandom(group, rng).id);
      team.push(...group.filter((a) => chosen.has(a.id)));
    }
    if (team.reduce((s, a) => s + a.price, 0) > budget) continue;
    const s = score(team, style, stats);
    if (s > bestScore) {
      best = team;
      bestScore = s;
    }
  }
  return best;
}

/** A repeatable random generator for tests (mulberry32). */
export function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

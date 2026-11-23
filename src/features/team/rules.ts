// Team rules shown in the app before saving (SPEC 3.1, 3.6).
// The server (save_lineup) checks them again and has the final word.

export const BUDGET = 100;
export const TEAM_SIZE = 6;
export const PER_GENDER = 3;
/** Cheapest possible price (SPEC 3.2). */
export const MIN_PRICE = 5;

export interface PricedAthlete {
  id: number;
  gender: string;
  price: number;
}

export interface LineupSummary {
  men: number;
  women: number;
  spent: number;
  remaining: number;
}

// `budget`: 100, or more for a team the admin gave extra snowflakes to (23/11/2026).
export function summarizeLineup(lineup: PricedAthlete[], budget = BUDGET): LineupSummary {
  const spent = lineup.reduce((sum, a) => sum + a.price, 0);
  return {
    men: lineup.filter((a) => a.gender === 'M').length,
    women: lineup.filter((a) => a.gender === 'F').length,
    spent,
    remaining: budget - spent,
  };
}

export type AddBlock = 'already' | 'full' | 'gender_full' | 'over_budget';

/** Why an athlete cannot be added to the lineup, or null if it can. */
export function addBlock(lineup: PricedAthlete[], athlete: PricedAthlete, budget = BUDGET): AddBlock | null {
  if (lineup.some((a) => a.id === athlete.id)) return 'already';
  if (lineup.length >= TEAM_SIZE) return 'full';
  const sameGender = lineup.filter((a) => a.gender === athlete.gender).length;
  if (sameGender >= PER_GENDER) return 'gender_full';
  if (summarizeLineup(lineup).spent + athlete.price > budget) return 'over_budget';
  return null;
}

/**
 * Highest price that still leaves enough credits to fill the other empty slots
 * at the minimum price (null when the lineup is full).
 */
export function maxAffordablePrice(lineup: PricedAthlete[], budget = BUDGET): number | null {
  const slotsAfter = TEAM_SIZE - lineup.length - 1;
  if (slotsAfter < 0) return null;
  return summarizeLineup(lineup, budget).remaining - slotsAfter * MIN_PRICE;
}

/** True when the athlete can be bought now without making the team impossible to complete. */
export function canPick(lineup: PricedAthlete[], athlete: PricedAthlete, budget = BUDGET): boolean {
  const max = maxAffordablePrice(lineup, budget);
  return addBlock(lineup, athlete, budget) === null && max !== null && athlete.price <= max;
}

export type LineupProblem = 'incomplete' | 'three_and_three' | 'over_budget' | 'captain';

/** Problems that would stop the lineup from being saved. */
export function lineupProblems(
  lineup: PricedAthlete[],
  captainId: number | null,
  budget = BUDGET,
): LineupProblem[] {
  const problems: LineupProblem[] = [];
  const summary = summarizeLineup(lineup, budget);
  if (lineup.length !== TEAM_SIZE) problems.push('incomplete');
  else if (summary.men !== PER_GENDER || summary.women !== PER_GENDER) problems.push('three_and_three');
  if (summary.spent > budget) problems.push('over_budget');
  const ids = lineup.map((a) => a.id);
  if (captainId === null || !ids.includes(captainId)) {
    problems.push('captain');
  }
  return problems;
}

/** Transfers = athletes not in last round's lineup (null before the team's first round). */
export function countTransfers(previousIds: number[] | null, nextIds: number[]): number {
  if (previousIds === null) return 0;
  return nextIds.filter((id) => !previousIds.includes(id)).length;
}

/**
 * True when the changes go beyond the free transfers (free = null means unlimited).
 * 1 free transfer per week, not saved up; no paid extra transfers and no joker
 * (decided by Luca, 06/11/2026).
 */
export function tooManyTransfers(freeTransfers: number | null, used: number): boolean {
  return freeTransfers !== null && used > freeTransfers;
}

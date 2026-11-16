export const MIN_PRICE = 5;
export const MAX_PRICE = 35;
export const POINTS_PER_CREDIT = 55;

/**
 * Athlete price from World Cup overall points (SPEC 3.2).
 * Pass `olderSeasonPoints` for athletes returning from injury: the average of
 * the last two seasons is used instead.
 */
export function athletePrice(prevSeasonPoints: number | null, olderSeasonPoints?: number): number {
  const prev = prevSeasonPoints ?? 0;
  const points = olderSeasonPoints === undefined ? prev : (prev + olderSeasonPoints) / 2;
  const price = Math.round(MIN_PRICE + points / POINTS_PER_CREDIT);
  return Math.min(MAX_PRICE, Math.max(MIN_PRICE, price));
}

/**
 * Price of an athlete added during the season from a FIS start list (newcomers,
 * returns from injury or retirement): the best of the last three seasons
 * (decided by Luca on 16/11/2026; before, the average of the last two). A
 * champion back after injuries does not cost the minimum; a newcomer costs 5.
 */
export function returningPrice(lastSeasonsPoints: (number | null | undefined)[]): number {
  const best = Math.max(0, ...lastSeasonsPoints.slice(0, 3).map((p) => p ?? 0));
  return athletePrice(best);
}

import { describe, expect, it } from 'vitest';

import { athletePrice, returningPrice } from './price';

describe('athletePrice', () => {
  it('is 5 + points / 55, rounded', () => {
    expect(athletePrice(990)).toBe(23);
    expect(athletePrice(330)).toBe(11);
  });

  it('is 5 credits without points', () => {
    expect(athletePrice(0)).toBe(5);
    expect(athletePrice(null)).toBe(5);
  });

  it('is capped at 35 credits', () => {
    expect(athletePrice(2000)).toBe(35);
  });

  it('averages the last two seasons after an injury (Brignone example)', () => {
    expect(athletePrice(101, 1594)).toBe(20);
  });
});

describe('returningPrice', () => {
  it('uses the best of the last three seasons', () => {
    // Back after two seasons out: priced on the season before the injury.
    expect(returningPrice([0, 0, 990])).toBe(23);
    expect(returningPrice([101, 1594, 400])).toBe(34);
    expect(returningPrice([330, null, undefined])).toBe(11);
  });
  it('a newcomer costs 5, a fourth season back does not count', () => {
    expect(returningPrice([])).toBe(5);
    expect(returningPrice([0, 0, 0, 1800])).toBe(5);
  });
});

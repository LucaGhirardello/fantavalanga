import { describe, expect, it } from 'vitest';

import { athletePrice } from './price';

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

import { describe, expect, it } from 'vitest';

import { lockLevel, ringParts } from './lock-level';

describe('lock countdown', () => {
  it('turns orange under 24 hours and red in the last hour', () => {
    expect(lockLevel(3 * 86_400_000)).toBe('normal');
    expect(lockLevel(86_400_000)).toBe('soon');
    expect(lockLevel(3_600_000)).toBe('last');
    expect(lockLevel(0)).toBe('locked');
  });
  it('splits the time left into days, hours and minutes', () => {
    expect(ringParts((2 * 1440 + 5 * 60 + 7) * 60_000 + 30_000)).toEqual({ days: 2, hours: 5, minutes: 7 });
    expect(ringParts(-5)).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

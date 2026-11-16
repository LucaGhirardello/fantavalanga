import { describe, expect, it } from 'vitest';

import { blockOf, raceBlocks } from './blocks';

describe('raceBlocks', () => {
  it('consecutive race days make one block; a free day starts a new one', () => {
    const blocks = raceBlocks(['2026-12-20', '2026-12-18', '2026-12-19', '2026-12-19', '2026-12-21', '2026-12-23', '2026-12-28']);
    expect(blocks).toEqual([
      { start: '2026-12-18', end: '2026-12-21' },
      { start: '2026-12-23', end: '2026-12-23' },
      { start: '2026-12-28', end: '2026-12-28' },
    ]);
  });
  it('a single midweek race is a block of its own', () => {
    expect(raceBlocks(['2027-01-17', '2027-01-19', '2027-01-22'])).toHaveLength(3);
  });
  it('across months and summer time', () => {
    expect(raceBlocks(['2026-10-31', '2026-11-01'])).toEqual([{ start: '2026-10-31', end: '2026-11-01' }]);
  });
});

describe('blockOf', () => {
  const blocks = raceBlocks(['2026-11-14', '2026-11-15', '2026-11-21', '2026-11-22']);
  it('the block containing the date, else the next one, else the last', () => {
    expect(blockOf(blocks, '2026-11-15')).toBe(0);
    expect(blockOf(blocks, '2026-11-18')).toBe(1);
    expect(blockOf(blocks, '2026-12-01')).toBe(1);
  });
});

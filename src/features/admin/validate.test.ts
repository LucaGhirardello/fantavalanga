import { describe, expect, it } from 'vitest';

import { byResult } from './race-label';
import { validBonusType } from './validate';

describe('validBonusType', () => {
  const ok = { code: 'SELFIE', label: 'Selfie', points: '5' };
  it('accepts a valid bonus', () => expect(validBonusType(ok)).toBe(true));
  it('rejects points outside 1-15', () => {
    expect(validBonusType({ ...ok, points: '0' })).toBe(false);
    expect(validBonusType({ ...ok, points: '16' })).toBe(false);
    expect(validBonusType({ ...ok, points: '2.5' })).toBe(false);
  });
  it('rejects bad codes and short names', () => {
    expect(validBonusType({ ...ok, code: 'selfie' })).toBe(false);
    expect(validBonusType({ ...ok, code: '1SELFIE' })).toBe(false);
    expect(validBonusType({ ...ok, label: ' x ' })).toBe(false);
  });
});

describe('byResult', () => {
  it('puts ranked athletes first, then the others by status and bib', () => {
    const rows = [
      { rank: null, status: 'DNF', bib: 7 },
      { rank: 2, status: 'OK', bib: 1 },
      { rank: null, status: 'DNF', bib: 3 },
      { rank: 1, status: 'OK', bib: 9 },
      { rank: null, status: 'DNS', bib: 2 },
    ];
    expect([...rows].sort(byResult).map((r) => r.bib)).toEqual([9, 1, 3, 7, 2]);
  });
});

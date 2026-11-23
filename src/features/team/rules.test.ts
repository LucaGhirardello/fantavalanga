import { describe, expect, it } from 'vitest';

import { addBlock, canPick, countTransfers, lineupProblems, maxAffordablePrice, summarizeLineup, tooManyTransfers } from './rules';

const man = (id: number, price: number) => ({ id, gender: 'M', price });
const woman = (id: number, price: number) => ({ id, gender: 'F', price });

// SPEC 3.10 example team: exactly 100 credits.
const specTeam = [man(1, 35), man(2, 17), man(3, 6), woman(4, 23), woman(5, 11), woman(6, 8)];

describe('summarizeLineup', () => {
  it('counts men, women and credits', () => {
    expect(summarizeLineup(specTeam)).toEqual({ men: 3, women: 3, spent: 100, remaining: 0 });
  });
});

describe('addBlock', () => {
  it('allows an athlete that fits', () => {
    expect(addBlock([man(1, 35)], woman(4, 23))).toBeNull();
  });

  it('blocks duplicates, a full team, a fourth man and the budget', () => {
    expect(addBlock([man(1, 35)], man(1, 35))).toBe('already');
    expect(addBlock(specTeam, woman(9, 5))).toBe('full');
    expect(addBlock([man(1, 10), man(2, 10), man(3, 10)], man(9, 5))).toBe('gender_full');
    expect(addBlock([man(1, 35), man(2, 35), woman(4, 25)], woman(9, 6))).toBe('over_budget');
  });

  it('allows spending exactly 100 credits', () => {
    expect(addBlock(specTeam.slice(0, 5), woman(6, 8))).toBeNull();
  });
});

describe('lineupProblems', () => {
  it('accepts the SPEC example team with its captain (no vice-captain)', () => {
    expect(lineupProblems(specTeam, 1)).toEqual([]);
  });

  it('reports missing athletes and a missing captain', () => {
    expect(lineupProblems(specTeam.slice(0, 5), 1)).toContain('incomplete');
    expect(lineupProblems(specTeam, null)).toContain('captain');
    expect(lineupProblems(specTeam, 99)).toContain('captain');
  });
});

describe('transfers', () => {
  it('counts athletes that were not in the previous lineup', () => {
    expect(countTransfers([1, 2, 3, 4, 5, 6], [1, 2, 7, 4, 5, 8])).toBe(2);
    expect(countTransfers(null, [1, 2, 3, 4, 5, 6])).toBe(0);
  });

  it('allows only the free transfer (no joker), unlimited before the first round', () => {
    expect(tooManyTransfers(1, 1)).toBe(false);
    expect(tooManyTransfers(1, 2)).toBe(true);
    expect(tooManyTransfers(null, 6)).toBe(false);
  });
});

describe('canPick', () => {
  const m = (id: number, price: number) => ({ id, gender: 'M', price });
  const f = (id: number, price: number) => ({ id, gender: 'F', price });

  it('keeps enough credits for the empty slots (5 each)', () => {
    // 3 picked for 70: 30 left, 2 more slots after this one → at most 20.
    const lineup = [m(1, 30), m(2, 20), f(3, 20)];
    expect(maxAffordablePrice(lineup)).toBe(20);
    expect(canPick(lineup, f(4, 20))).toBe(true);
    expect(canPick(lineup, f(5, 21))).toBe(false);
  });
  it('hides athletes of a full gender, already picked or when the team is full', () => {
    const lineup = [m(1, 10), m(2, 10), m(3, 10)];
    expect(canPick(lineup, m(4, 5))).toBe(false);
    expect(canPick(lineup, m(1, 10))).toBe(false);
    expect(canPick(lineup, f(5, 35))).toBe(true);
    const full = [...lineup, f(5, 10), f(6, 10), f(7, 10)];
    expect(maxAffordablePrice(full)).toBeNull();
    expect(canPick(full, f(8, 5))).toBe(false);
  });
});

describe('extra snowflakes (admin, 23/11/2026)', () => {
  const pricey = [man(1, 35), man(2, 17), man(3, 6), woman(4, 23), woman(5, 11), woman(6, 13)];
  it('a team with +5 can spend 105', () => {
    expect(lineupProblems(pricey, 1)).toContain('over_budget');
    expect(lineupProblems(pricey, 1, 105)).toEqual([]);
    expect(summarizeLineup(specTeam, 110).remaining).toBe(10);
    expect(addBlock(specTeam.slice(0, 5), woman(7, 12))).toBe('over_budget');
    expect(addBlock(specTeam.slice(0, 5), woman(7, 12), 105)).toBeNull();
    expect(canPick(specTeam.slice(0, 5), woman(7, 12), 105)).toBe(true);
  });
});

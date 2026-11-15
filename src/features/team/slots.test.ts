import { describe, expect, it } from 'vitest';

import type { ListedAthlete } from '@/features/athletes/filter';

import { assignSlots } from './slots';

const a = (id: number, gender: 'M' | 'F') => ({ id, gender }) as ListedAthlete;

describe('assignSlots', () => {
  it('fills the first free slot of the athlete\'s sex and keeps everyone in place', () => {
    let slots = assignSlots(Array(6).fill(null), [a(1, 'F'), a(2, 'M'), a(3, 'F')]);
    expect(slots).toEqual([1, 3, null, 2, null, null]);
    // Removing 1 empties only its slot; a new woman takes it.
    slots = assignSlots(slots, [a(2, 'M'), a(3, 'F')]);
    expect(slots).toEqual([null, 3, null, 2, null, null]);
    slots = assignSlots(slots, [a(2, 'M'), a(3, 'F'), a(4, 'F')]);
    expect(slots).toEqual([4, 3, null, 2, null, null]);
  });
});

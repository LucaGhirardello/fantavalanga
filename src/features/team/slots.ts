import type { ListedAthlete } from '@/features/athletes/filter';

import { PER_GENDER } from './rules';

/**
 * Which athlete sits in which slot (0-2 women, 3-5 men). Athletes keep their slot:
 * removing one empties only that slot, a new one takes the first free slot of their sex.
 */
export function assignSlots(previous: (number | null)[], lineup: Pick<ListedAthlete, 'id' | 'gender'>[]): (number | null)[] {
  const ids = new Set(lineup.map((a) => a.id));
  const slots = previous.map((id) => (id !== null && ids.has(id) ? id : null));
  for (const a of lineup) {
    if (slots.includes(a.id)) continue;
    const from = a.gender === 'F' ? 0 : PER_GENDER;
    const free = slots.findIndex((id, i) => id === null && i >= from && i < from + PER_GENDER);
    if (free >= 0) slots[free] = a.id;
  }
  return slots;
}


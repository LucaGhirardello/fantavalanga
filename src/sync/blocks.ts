// Rounds ("giornate") as blocks of races on consecutive days (Luca, 16/11/2026): a day
// without races ends a block. Before each block the market opens again: one free
// change and the captain, locked 1 hour before the block's first race.
// Pure: dates in, blocks out. Used by the seed, the calendar restructure and the FIS sync.

const DAY = 86_400_000;
const dayNumber = (isoDate: string) => Math.round(Date.parse(`${isoDate}T12:00:00Z`) / DAY);

export interface Block {
  /** First and last race day (YYYY-MM-DD). */
  start: string;
  end: string;
}

/** Groups race days (any order, repeats allowed) into blocks of consecutive days. */
export function raceBlocks(dates: string[]): Block[] {
  const days = [...new Set(dates)].sort();
  const blocks: Block[] = [];
  for (const d of days) {
    const last = blocks[blocks.length - 1];
    if (last && dayNumber(d) - dayNumber(last.end) <= 1) last.end = d;
    else blocks.push({ start: d, end: d });
  }
  return blocks;
}

/** Index of the block a date belongs to; a date on a free day goes to the next block (or the last). */
export function blockOf(blocks: Block[], date: string): number {
  const inside = blocks.findIndex((b) => b.start <= date && date <= b.end);
  if (inside >= 0) return inside;
  const next = blocks.findIndex((b) => b.start > date);
  return next >= 0 ? next : blocks.length - 1;
}

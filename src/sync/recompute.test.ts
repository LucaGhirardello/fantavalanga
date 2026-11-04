import { describe, expect, it } from 'vitest';

import { readAll } from './recompute';

describe('readAll', () => {
  it('reads every page until a short one', async () => {
    const table = Array.from({ length: 2500 }, (_, i) => i);
    const calls: [number, number][] = [];
    const rows = await readAll(async (from, to) => {
      calls.push([from, to]);
      return { data: table.slice(from, to + 1), error: null };
    }, 'read');
    expect(rows).toEqual(table);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('names what failed', async () => {
    await expect(readAll(async () => ({ data: null, error: { message: 'boom' } }), 'read results')).rejects.toThrow(
      'read results: boom',
    );
  });
});

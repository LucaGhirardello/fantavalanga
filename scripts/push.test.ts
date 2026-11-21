import { describe, expect, it, vi } from 'vitest';

vi.mock('web-push', () => ({ default: {} }));

const { eachLimited } = await import('./push');

describe('eachLimited', () => {
  it('does every item, never more than the limit at once', async () => {
    let running = 0;
    let most = 0;
    const done: number[] = [];
    await eachLimited([...Array(60).keys()], 7, async (i) => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 1));
      done.push(i);
      running--;
    });
    expect(done.sort((a, b) => a - b)).toEqual([...Array(60).keys()]);
    expect(most).toBeLessThanOrEqual(7);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchRace, FisUnavailableError } from './fis-client';

const answer = (status: number) => new Response(status === 200 ? '<html></html>' : 'error', { status });

/** Runs a request with fake timers (retry pauses pass at once) and returns the result or the error. */
async function run(): Promise<string | Error> {
  const result = fetchRace('131698').catch((e: Error) => e);
  await vi.runAllTimersAsync();
  return result;
}

describe('FIS client', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries a 502 and returns the page when FIS comes back', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(answer(502)).mockResolvedValueOnce(answer(200));
    vi.stubGlobal('fetch', fetch);
    expect(await run()).toBe('<html></html>');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('gives up after 3 attempts with "FIS unavailable"', async () => {
    const fetch = vi.fn().mockImplementation(async () => answer(502));
    vi.stubGlobal('fetch', fetch);
    const error = await run();
    expect(error).toBeInstanceOf(FisUnavailableError);
    expect((error as Error).message).toMatch(/^FIS 502 for /);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('treats timeouts and network errors as FIS unavailable', async () => {
    const timeout = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    const fetch = vi.fn().mockRejectedValueOnce(timeout).mockRejectedValueOnce(new TypeError('fetch failed')).mockRejectedValueOnce(timeout);
    vi.stubGlobal('fetch', fetch);
    const error = await run();
    expect(error).toBeInstanceOf(FisUnavailableError);
    expect((error as Error).message).toMatch(/^FIS no answer in 30s for /);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('never retries a 404 and does not call it FIS unavailable', async () => {
    const fetch = vi.fn().mockImplementation(async () => answer(404));
    vi.stubGlobal('fetch', fetch);
    const error = await run();
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(FisUnavailableError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('asks for a timeout on every request', async () => {
    const fetch = vi.fn().mockResolvedValue(answer(200));
    vi.stubGlobal('fetch', fetch);
    await run();
    expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
});

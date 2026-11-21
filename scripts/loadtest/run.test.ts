import { describe, expect, it, vi } from 'vitest';

vi.stubEnv('LOADTEST_SUPABASE_URL', 'https://test.example');
vi.stubEnv('LOADTEST_PUBLISHABLE_KEY', 'a');
vi.stubEnv('LOADTEST_SECRET_KEY', 'b');
vi.stubEnv('LOADTEST_PASSWORD', 'c');

const { percentile } = await import('./run');

describe('percentile', () => {
  it('p50 and p95 of a list', () => {
    const values = [...Array(100).keys()].map((i) => i + 1);
    expect(percentile(values, 50)).toBe(50);
    expect(percentile(values, 95)).toBe(95);
    expect(percentile([], 95)).toBe(0);
  });
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/react-native', () => ({ init: vi.fn(), setUser: vi.fn() }));
const { scrub } = await import('./sentry');

describe('scrub', () => {
  it('blanks sign-in tokens in addresses', () => {
    expect(scrub('fantavalanga://auth#access_token=eyJabc.def&refresh_token=xyz&type=magiclink')).toBe(
      'fantavalanga://auth#access_token=[removed]&refresh_token=[removed]&type=magiclink',
    );
    expect(scrub('https://fantavalanga.com/?code=123abc')).toBe('https://fantavalanga.com/?code=[removed]');
  });
  it('blanks email addresses', () => {
    expect(scrub('failed for mario.rossi@gmail.com')).toBe('failed for [email]');
  });
});

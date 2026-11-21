import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-apple-authentication', () => ({}));
vi.mock('expo-linking', () => ({ createURL: () => 'fantavalanga://auth' }));
vi.mock('expo-web-browser', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('./supabase', () => ({ supabase: {} }));

const { authParams } = await import('./native-auth');

describe('authParams', () => {
  it('reads the tokens of the email link (implicit flow, after #)', () => {
    expect(authParams('fantavalanga://auth#access_token=a1&refresh_token=r1&type=magiclink')).toEqual({
      accessToken: 'a1',
      refreshToken: 'r1',
      code: undefined,
      error: undefined,
    });
  });
  it('reads the code (PKCE, after ?)', () => {
    expect(authParams('fantavalanga://auth?code=c9').code).toBe('c9');
  });
  it('reads an error', () => {
    expect(authParams('fantavalanga://auth#error=access_denied&error_description=Email+link+is+invalid').error).toBe('Email link is invalid');
  });
  it('nothing in a plain address', () => {
    expect(authParams('fantavalanga://auth')).toEqual({ accessToken: undefined, refreshToken: undefined, code: undefined, error: undefined });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

const platform = { OS: 'ios' };
const signInAsync = vi.fn();
const invoke = vi.fn();

vi.mock('react-native', () => ({ Platform: platform }));
vi.mock('expo-apple-authentication', () => ({ signInAsync: (...a: unknown[]) => signInAsync(...a) }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));

const { disconnectApple, usesApple } = await import('./apple-disconnect');

const answer = (data: unknown, error: unknown = null) => Promise.resolve({ data, error });

beforeEach(() => {
  platform.OS = 'ios';
  signInAsync.mockReset();
  invoke.mockReset();
});

describe('usesApple', () => {
  it('sees an Apple identity or provider', () => {
    expect(usesApple({ identities: [{ provider: 'apple' }], app_metadata: {} } as never)).toBe(true);
    expect(usesApple({ identities: [], app_metadata: { providers: ['email', 'apple'] } } as never)).toBe(true);
    expect(usesApple({ identities: [{ provider: 'email' }], app_metadata: { providers: ['email'] } } as never)).toBe(false);
    expect(usesApple(null)).toBe(false);
  });
});

describe('disconnectApple', () => {
  it('is manual off the iPhone, without asking anything', async () => {
    platform.OS = 'android';
    expect(await disconnectApple()).toBe('manual');
    expect(invoke).not.toHaveBeenCalled();
    expect(signInAsync).not.toHaveBeenCalled();
  });

  it('never opens Apple’s sheet when the server is not ready or not reachable', async () => {
    invoke.mockReturnValueOnce(answer({ ready: false }));
    expect(await disconnectApple()).toBe('manual');
    invoke.mockReturnValueOnce(answer(null, new Error('FunctionsFetchError')));
    expect(await disconnectApple()).toBe('manual');
    invoke.mockReturnValueOnce(Promise.reject(new Error('offline')));
    expect(await disconnectApple()).toBe('manual');
    expect(signInAsync).not.toHaveBeenCalled();
  });

  it('revokes with the fresh code from Apple’s sheet', async () => {
    invoke.mockReturnValueOnce(answer({ ready: true })).mockReturnValueOnce(answer({ revoked: true }));
    signInAsync.mockResolvedValueOnce({ authorizationCode: 'c0de-from-apple' });
    expect(await disconnectApple()).toBe('revoked');
    expect(invoke).toHaveBeenLastCalledWith('apple-revoke', { body: { code: 'c0de-from-apple' } });
    expect(signInAsync).toHaveBeenCalledWith({ requestedScopes: [] });
  });

  it('stops when the sheet is closed, manual on other sheet errors or a failed revocation', async () => {
    invoke.mockReturnValue(answer({ ready: true }));
    signInAsync.mockRejectedValueOnce(Object.assign(new Error('closed'), { code: 'ERR_REQUEST_CANCELED' }));
    expect(await disconnectApple()).toBe('cancelled');
    signInAsync.mockRejectedValueOnce(Object.assign(new Error('nope'), { code: 'ERR_REQUEST_UNKNOWN' }));
    expect(await disconnectApple()).toBe('manual');
    signInAsync.mockResolvedValueOnce({ authorizationCode: null });
    expect(await disconnectApple()).toBe('manual');
    invoke.mockReset();
    invoke.mockReturnValueOnce(answer({ ready: true })).mockReturnValueOnce(answer({ revoked: false, reason: 'other_apple_id' }));
    signInAsync.mockResolvedValueOnce({ authorizationCode: 'c0de' });
    expect(await disconnectApple()).toBe('manual');
  });
});

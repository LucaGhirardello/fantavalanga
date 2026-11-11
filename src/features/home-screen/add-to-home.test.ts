import { describe, expect, it, vi } from 'vitest';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

const { isIphoneSafari } = await import('./add-to-home');

describe('isIphoneSafari', () => {
  it('recognises Safari on iPhone only', () => {
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    expect(isIphoneSafari(safari)).toBe(true);
    expect(isIphoneSafari(safari.replace('Version/18.0', 'CriOS/130.0'))).toBe(false);
    expect(isIphoneSafari('Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36')).toBe(false);
  });
});

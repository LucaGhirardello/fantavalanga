import { describe, expect, it } from 'vitest';

import { timeLeft } from './format';

describe('timeLeft', () => {
  const now = Date.parse('2026-11-12T10:00:00Z');
  it('says how long is left', () => {
    expect(timeLeft('2026-11-14T15:30:00Z', now)).toBe('2 giorni e 5 ore');
    expect(timeLeft('2026-11-13T10:00:00Z', now)).toBe('1 giorno');
    expect(timeLeft('2026-11-12T13:10:00Z', now)).toBe('3 ore e 10 minuti');
    expect(timeLeft('2026-11-12T11:00:00Z', now)).toBe('1 ora');
    expect(timeLeft('2026-11-12T10:01:30Z', now)).toBe('1 minuto');
    expect(timeLeft('2026-11-12T09:59:00Z', now)).toBeNull();
  });
});

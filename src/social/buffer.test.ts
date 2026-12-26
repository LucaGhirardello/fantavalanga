import { describe, expect, it } from 'vitest';

import { romeDay, servicesToDo, shortAllowed, youtubeTitle } from './buffer';

describe('buffer helpers', () => {
  it('uses the day in Rome', () => {
    expect(romeDay(new Date('2026-12-27T23:30:00Z'))).toBe('2026-12-28');
    expect(romeDay(new Date('2026-12-27T22:30:00Z'))).toBe('2026-12-27');
  });

  it('allows one Short a day', () => {
    const now = new Date('2026-12-28T20:00:00Z');
    expect(shortAllowed(now, null)).toBe(true);
    expect(shortAllowed(now, '2026-12-27')).toBe(true);
    expect(shortAllowed(now, '2026-12-28')).toBe(false);
  });

  it('makes a YouTube title from the first line', () => {
    expect(youtubeTitle('\nGiornata 8 <del> FantaValanga ⛷️\n\nresto')).toBe('Giornata 8 del FantaValanga ⛷️');
    expect(youtubeTitle('x'.repeat(150))).toHaveLength(100);
  });

  it('lists the channels still to do', () => {
    expect(servicesToDo({})).toEqual(['tiktok', 'youtube']);
    expect(servicesToDo({ youtube: { skipped: 'one a day', at: '' } })).toEqual(['tiktok']);
  });
});

import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { isMailHour, playerMail, playerPush } from './player-mails';

describe('player emails', () => {
  it('each has its own link, the stop link and pictures that exist', () => {
    for (const kind of ['team', 'league'] as const) {
      const mail = playerMail(kind, 'abc-123');
      expect(mail.html).toContain('https://fantavalanga.com/stop-mail?t=abc-123');
      expect(mail.text).toContain('https://fantavalanga.com/stop-mail?t=abc-123');
      const pictures = [...mail.html.matchAll(/src="https:\/\/fantavalanga\.com\/(mail\/[^"]+)"/g)].map((m) => m[1]);
      expect(pictures).toHaveLength(3);
      for (const file of pictures) expect(existsSync(`public/${file}`), file).toBe(true);
    }
    expect(playerMail('league', 'x').html).toContain('href="https://fantavalanga.com/leagues"');
    expect(playerPush('league').url).toBe('/leagues');
  });

  it('leaves only by day, Italian time', () => {
    expect(isMailHour(Date.parse('2026-12-27T07:59:00Z'))).toBe(false);
    expect(isMailHour(Date.parse('2026-12-27T08:00:00Z'))).toBe(true);
    expect(isMailHour(Date.parse('2026-12-27T18:59:00Z'))).toBe(true);
    expect(isMailHour(Date.parse('2026-12-27T19:00:00Z'))).toBe(false);
    expect(isMailHour(Date.parse('2026-12-27T23:30:00Z'))).toBe(false);
  });
});

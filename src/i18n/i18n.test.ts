import { afterEach, describe, expect, it } from 'vitest';

import { CURRENCY, strings } from '@/constants/strings';
import { timeLeft } from '@/lib/format';

import { applyLanguage, detectLanguage, TRANSLATIONS } from './index';
import { currentLang, dateLocale } from './locale';

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);
const kind = (v: unknown) => (Array.isArray(v) ? 'array' : typeof v);

/** Every translated text must exist in Italian, with the same kind (and functions the same arguments). */
function mismatches(it: unknown, tr: unknown, path: string, out: string[]): string[] {
  if (!isPlain(tr)) return out;
  for (const [k, v] of Object.entries(tr)) {
    const p = `${path}.${k}`;
    const base = isPlain(it) ? it[k] : undefined;
    if (base === undefined) out.push(`${p}: not in Italian`);
    else if (kind(base) !== kind(v)) out.push(`${p}: ${kind(v)} instead of ${kind(base)}`);
    else if (typeof v === 'function' && (v as () => unknown).length !== (base as () => unknown).length) out.push(`${p}: arguments differ`);
    else if (isPlain(v)) mismatches(base, v, p, out);
  }
  return out;
}

const ITALIAN_TABS = { ...strings.tabs };

afterEach(() => applyLanguage('it'));

describe('translations', () => {
  for (const [lang, tr] of Object.entries(TRANSLATIONS)) {
    it(`${lang}: same keys and kinds as the Italian texts`, () => {
      expect(mismatches(strings, tr, 'strings', [])).toEqual([]);
    });
  }

  it('switches language in place and back to Italian', () => {
    const tabs = strings.tabs; // as screens keep it: `const t = strings.tabs`
    applyLanguage('de');
    expect(tabs.profile).toBe('Profil');
    expect(currentLang()).toBe('de');
    expect(dateLocale()).toBe('de-DE');
    expect(CURRENCY.many).toBe('Flocken');
    expect(strings.admin.title).toBe('Pannello admin'); // not translated: stays Italian
    applyLanguage('lld');
    expect(dateLocale()).toBe('it-IT');
    applyLanguage('it');
    expect({ ...tabs }).toEqual(ITALIAN_TABS);
    expect(CURRENCY.many).toBe('fiocchi');
  });

  it('time left in the chosen language', () => {
    const now = Date.parse('2026-12-17T10:00:00Z');
    expect(timeLeft('2026-12-19T15:10:00Z', now)).toBe('2 giorni e 5 ore');
    applyLanguage('de');
    expect(timeLeft('2026-12-19T15:10:00Z', now)).toBe('2 Tage und 5 Stunden');
    expect(timeLeft('2026-12-17T10:01:00Z', now)).toBe('1 Minute');
  });

  it('follows the phone or browser language', () => {
    expect(detectLanguage(['de-AT', 'it-IT'])).toBe('de');
    expect(detectLanguage(['it-IT', 'de-DE'])).toBe('it');
    expect(detectLanguage(['en-US', 'de-DE'])).toBe('en');
    expect(detectLanguage(['fr-CH'])).toBe('fr');
    expect(detectLanguage(['sl-SI'])).toBe('sl');
    expect(detectLanguage(['es-ES', 'pt-BR'])).toBe('it');
    expect(detectLanguage([])).toBe('it');
  });
});

import { CURRENCY, strings } from '@/constants/strings';

import { de } from './de';
import { en } from './en';
import { fr } from './fr';
import { lld } from './lld';
import { sl } from './sl';
import { currentLang, setCurrentLang, type Lang } from './locale';

export { currentLang, dateLocale, DATE_LOCALES, type Lang } from './locale';

/**
 * Languages of the app (Luca, 17/12/2026): Italian (the original, in constants/strings.ts),
 * German, French, Slovenian, English (the main languages of the Alps, plus English) and
 * Ladin (Gherdëina). The other languages only list the texts they translate:
 * whatever is missing stays in Italian (e.g. the admin pages and the privacy notice).
 *
 * How it works: `strings` keeps being the one object every screen reads. Switching language
 * rewrites its texts in place (nested objects stay the same objects, so `const t = strings.x`
 * at the top of a file keeps working) and the app is drawn again from the top.
 */
export const LANGS: readonly Lang[] = ['it', 'de', 'fr', 'sl', 'en', 'lld'];

/** Each language's name, written in that language (shown in the picker as is). */
export const LANG_NAMES: Record<Lang, string> = {
  it: 'Italiano',
  de: 'Deutsch',
  fr: 'Français',
  sl: 'Slovenščina',
  en: 'English',
  lld: 'Ladin',
};

type Fn = (...args: never[]) => unknown;

/** A text function may return any wording (the Italian one's literal types do not bind). */
type Loose<R> = R extends string ? string : R extends object ? { readonly [K in keyof R]: Loose<R[K]> } : R;
type LooseFn<T> = T extends (...args: infer A) => infer R ? (...args: A) => Loose<R> : never;

/** A translation: the same shape as the Italian texts, every part optional, any wording. */
export type Translation<T> = T extends string
  ? string
  : T extends Fn
    ? LooseFn<T>
    : T extends readonly (infer U)[]
      ? readonly Full<U>[]
      : T extends object
        ? { readonly [K in keyof T]?: Translation<T[K]> }
        : T;

/** Inside arrays (e.g. the intro pages) each item is given whole. */
type Full<T> = T extends string ? string : T extends Fn ? LooseFn<T> : T extends object ? { readonly [K in keyof T]: Full<T[K]> } : T;

export type Strings = typeof strings;

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Copy of the plain objects (arrays and functions are never changed in place, so they are shared). */
function snapshot(v: Plain): Plain {
  const out: Plain = {};
  for (const [k, x] of Object.entries(v)) out[k] = isPlain(x) ? snapshot(x) : x;
  return out;
}

/** Writes `src` into `target` keeping `target`'s nested objects. */
function assign(target: Plain, src: Plain): void {
  for (const [k, v] of Object.entries(src)) {
    const cur = target[k];
    if (isPlain(v) && isPlain(cur)) assign(cur, v);
    else target[k] = v;
  }
}

const ITALIAN = snapshot(strings as unknown as Plain);
const ITALIAN_CURRENCY = { ...CURRENCY };
const CURRENCIES: Record<Lang, { one: string; many: string }> = {
  it: ITALIAN_CURRENCY,
  de: { one: 'Flocke', many: 'Flocken' },
  fr: { one: 'flocon', many: 'flocons' },
  sl: { one: 'snežinka', many: 'snežink' },
  en: { one: 'snowflake', many: 'snowflakes' },
  lld: { one: 'floc', many: 'flocs' },
};

export const TRANSLATIONS: Record<Exclude<Lang, 'it'>, Translation<Strings>> = { de, fr, sl, en, lld };

/** Puts the texts of `lang` into `strings` (and the currency name). */
export function applyLanguage(lang: Lang): void {
  assign(strings as unknown as Plain, ITALIAN);
  if (lang !== 'it') assign(strings as unknown as Plain, TRANSLATIONS[lang] as Plain);
  Object.assign(CURRENCY as unknown as Plain, CURRENCIES[lang]);
  setCurrentLang(lang);
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

/**
 * The language of the phone or browser: the first one it asks for that the app has,
 * otherwise Italian. Ladin is never detected (no phone has it): it is chosen by hand.
 */
export function detectLanguage(preferred: readonly string[]): Lang {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0];
    if (isLang(base)) return base;
  }
  return 'it';
}

/** "maschile", "women"…: lowercase after the discipline, but German nouns keep their capital ("Super-G Damen"). */
export function genderLabel(gender: string, label: string | undefined): string {
  const word = label ?? gender;
  return currentLang() === 'de' ? word : word.toLowerCase();
}

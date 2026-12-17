// The current language, kept apart from the texts so any file can read it (no import cycles).

export type Lang = 'it' | 'de' | 'fr' | 'sl' | 'en' | 'lld';

/** Locale used for dates and numbers: Ladin has none of its own, it uses Italian. */
export const DATE_LOCALES: Record<Lang, string> = { it: 'it-IT', de: 'de-DE', fr: 'fr-FR', sl: 'sl-SI', en: 'en-GB', lld: 'it-IT' };

let current: Lang = 'it';

export function currentLang(): Lang {
  return current;
}

export function setCurrentLang(lang: Lang): void {
  current = lang;
}

/** Locale for dates in the current language ("it-IT", "de-DE"). */
export function dateLocale(): string {
  return DATE_LOCALES[current];
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { applyLanguage, detectLanguage, isLang, type Lang } from './index';

// The language the user chose in Profilo, remembered on the device. Without a choice the
// app follows the phone or the browser (German → Deutsch, anything else → Italiano).

const KEY = 'skigame.language';

function deviceTags(): string[] {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    return [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  }
  try {
    return [Intl.DateTimeFormat().resolvedOptions().locale];
  } catch {
    return [];
  }
}

/** On the web the choice can be read at once (no flash of Italian before German). */
function storedNow(): Lang | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const v = window.localStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

function startLanguage(): Lang {
  const lang = storedNow() ?? detectLanguage(deviceTags());
  applyLanguage(lang);
  return lang;
}

interface LanguageValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(startLanguage);

  // In the apps the saved choice arrives a moment later.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (isLang(v)) {
          applyLanguage(v);
          setLangState(v);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = lang === 'lld' ? 'lld' : lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    applyLanguage(next);
    setLangState(next);
    AsyncStorage.setItem(KEY, next).catch(() => {});
  }, []);

  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** Draws its children again from scratch when the language changes, so every text is new. */
export function Relabel({ children }: { children: ReactNode }) {
  const { lang } = useLanguage();
  return <Fragment key={lang}>{children}</Fragment>;
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}

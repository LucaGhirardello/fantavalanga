import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme as useSystemScheme } from 'react-native';

// Light or dark (S6): follows the phone unless forced from Profile; the choice
// is remembered on the device.

export type AppearanceChoice = 'system' | 'light' | 'dark';
export type Scheme = 'light' | 'dark';

const KEY = 'skigame.appearance';

interface AppearanceValue {
  choice: AppearanceChoice;
  scheme: Scheme;
  setChoice: (choice: AppearanceChoice) => void;
}

const AppearanceContext = createContext<AppearanceValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const system = useSystemScheme();
  const [choice, setChoiceState] = useState<AppearanceChoice>('system');

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') setChoiceState(v);
      })
      .catch(() => {});
  }, []);

  const setChoice = useCallback((next: AppearanceChoice) => {
    setChoiceState(next);
    AsyncStorage.setItem(KEY, next).catch(() => {});
  }, []);

  const scheme: Scheme = choice === 'system' ? (system === 'dark' ? 'dark' : 'light') : choice;
  const value = useMemo(() => ({ choice, scheme, setChoice }), [choice, scheme, setChoice]);
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceValue {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('useAppearance must be used inside AppearanceProvider');
  return value;
}

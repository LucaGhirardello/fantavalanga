import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import type { View } from 'react-native';

// First-time help: the intro slides (/intro) and the guided tour that lights up
// one section at a time. What was seen is remembered on the device.

export const TOUR_STEPS = ['team', 'leagues', 'superLeague', 'races', 'rules', 'standings', 'menu'] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const SEEN_KEY = 'skigame.introSeen';

interface TourValue {
  /** null while reading the device storage. */
  introSeen: boolean | null;
  markIntroSeen: () => void;
  resetIntro: () => void;
  step: TourStep | null;
  start: () => void;
  next: () => void;
  stop: () => void;
  targets: Partial<Record<TourStep, Rect>>;
  register: (key: TourStep, rect: Rect) => void;
}

const TourContext = createContext<TourValue | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const [introSeen, setIntroSeen] = useState<boolean | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [targets, setTargets] = useState<Partial<Record<TourStep, Rect>>>({});

  useEffect(() => {
    AsyncStorage.getItem(SEEN_KEY)
      .then((v) => setIntroSeen(v === '1'))
      .catch(() => setIntroSeen(true)); // no storage: do not insist
  }, []);

  const markIntroSeen = useCallback(() => {
    setIntroSeen(true);
    AsyncStorage.setItem(SEEN_KEY, '1').catch(() => {});
  }, []);
  const resetIntro = useCallback(() => {
    setIntroSeen(false);
    AsyncStorage.removeItem(SEEN_KEY).catch(() => {});
  }, []);

  const register = useCallback((key: TourStep, rect: Rect) => {
    setTargets((t) => {
      const old = t[key];
      if (old && old.x === rect.x && old.y === rect.y && old.width === rect.width && old.height === rect.height) return t;
      return { ...t, [key]: rect };
    });
  }, []);

  const value = useMemo<TourValue>(
    () => ({
      introSeen,
      markIntroSeen,
      resetIntro,
      step: index === null ? null : TOUR_STEPS[index],
      start: () => setIndex(0),
      next: () => setIndex((i) => (i === null || i + 1 >= TOUR_STEPS.length ? null : i + 1)),
      stop: () => setIndex(null),
      targets,
      register,
    }),
    [introSeen, markIntroSeen, resetIntro, index, targets, register],
  );
  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour(): TourValue {
  const value = useContext(TourContext);
  if (!value) throw new Error('useTour must be used inside TourProvider');
  return value;
}

/** Ref and onLayout for an element the tour can light up (measured in window coordinates). */
export function useTourTarget(key: TourStep) {
  const { register } = useTour();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const onLayout = useCallback(() => {
    // Measure after layout settles (tab bars move into place on the first frames).
    requestAnimationFrame(() =>
      ref.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) register(key, { x, y, width, height });
      }),
    );
  }, [key, register]);
  return { ref, onLayout };
}

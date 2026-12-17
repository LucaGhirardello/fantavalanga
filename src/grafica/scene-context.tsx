// The scene of the race weekend (SPEC 5b, H2), shared by the Team screen (its
// background and glass panels) and the tab bar (its tint on race weekends).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { mondayOf } from '@/lib/rome-time';
import { supabase } from '@/lib/supabase';

import { chooseScene, type SceneRace } from './choose-scene';
import { SCENES, type SceneInfo } from './sfondi.generated';

export interface SceneValue {
  key: string;
  info: SceneInfo;
  /** True from the first race of the week to the evening of the last. */
  weekend: boolean;
}

const NORMAL: SceneValue = { key: 'normale', info: SCENES.normale, weekend: false };
const SceneContext = createContext<SceneValue>(NORMAL);

const romeToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Reads this week's races and picks the scene; again every 10 minutes (a race may start). */
export function SceneProvider({ children }: { children: React.ReactNode }) {
  const [races, setRaces] = useState<SceneRace[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const load = useCallback(async () => {
    const monday = mondayOf(romeToday());
    const { data, error } = await supabase
      .from('races')
      .select('race_date, start_time, status, sfondo, gender, country')
      .gte('race_date', monday)
      .lte('race_date', addDays(monday, 6));
    // Before the H2 migration there is no "sfondo": always the normal scene.
    if (!error) setRaces((data ?? []) as SceneRace[]);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first read of the week's races
    void load();
    const id = setInterval(() => {
      setNow(Date.now());
      void load();
    }, 10 * 60_000);
    return () => clearInterval(id);
  }, [load]);
  const value = useMemo<SceneValue>(() => {
    const key = chooseScene(races, now);
    const info = SCENES[key] ?? SCENES.normale;
    return { key: SCENES[key] ? key : 'normale', info, weekend: key !== 'normale' };
  }, [races, now]);
  return <SceneContext.Provider value={value}>{children}</SceneContext.Provider>;
}

export function useScene(): SceneValue {
  return useContext(SceneContext);
}

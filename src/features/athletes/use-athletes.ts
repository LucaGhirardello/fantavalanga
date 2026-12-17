import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import type { ListedAthlete } from './filter';

type Status = 'loading' | 'ready' | 'error';

// One request shared by every screen that shows athletes.
let cache: Promise<ListedAthlete[]> | null = null;

function fetchAthletes(): Promise<ListedAthlete[]> {
  cache ??= (async () => {
    const query = (columns: string) =>
      supabase.from('athletes').select(columns).order('popularity', { ascending: false });
    // Also the athletes out of the price list (active = false, e.g. retired): they stay in the
    // teams that have them; the list and "Fammi una squadra" never offer them (17/12/2026).
    let { data, error } = await query('id, first_name, last_name, gender, nation, disciplines, price, popularity, photo_path, active');
    // Database without the photo columns yet (migration not applied): read without photos.
    if (error?.code === '42703') ({ data, error } = await query('id, first_name, last_name, gender, nation, disciplines, price, popularity, active'));
    if (error) throw error;
    return (data ?? []) as unknown as ListedAthlete[];
  })();
  cache.catch(() => {
    cache = null;
  });
  return cache;
}

/** Loads the athletes (readable without signing in); `inPriceList` tells which can be picked. */
export function useAthletes() {
  const [athletes, setAthletes] = useState<ListedAthlete[]>([]);
  const [status, setStatus] = useState<Status>('loading');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      setAthletes(await fetchAthletes());
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    load();
  }, [load]);

  return { athletes, status, reload: load };
}

import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import type { ListedAthlete } from './filter';

type Status = 'loading' | 'ready' | 'error';

// One request shared by every screen that shows athletes.
let cache: Promise<ListedAthlete[]> | null = null;

function fetchAthletes(): Promise<ListedAthlete[]> {
  cache ??= (async () => {
    const { data, error } = await supabase
      .from('athletes')
      .select('id, first_name, last_name, gender, nation, disciplines, price, popularity, photo_path')
      .eq('active', true)
      .order('popularity', { ascending: false });
    if (error) throw error;
    return data;
  })();
  cache.catch(() => {
    cache = null;
  });
  return cache;
}

/** Loads the active athletes of the price list (readable without signing in). */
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

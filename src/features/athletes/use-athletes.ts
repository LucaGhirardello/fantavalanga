import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import type { ListedAthlete } from './filter';

type Status = 'loading' | 'ready' | 'error';

/** Loads the active athletes of the price list (readable without signing in). */
export function useAthletes() {
  const [athletes, setAthletes] = useState<ListedAthlete[]>([]);
  const [status, setStatus] = useState<Status>('loading');

  const load = useCallback(async () => {
    setStatus('loading');
    const { data, error } = await supabase
      .from('athletes')
      .select('id, first_name, last_name, gender, nation, disciplines, price, popularity')
      .eq('active', true)
      .order('popularity', { ascending: false });
    if (error) {
      setStatus('error');
      return;
    }
    setAthletes(data);
    setStatus('ready');
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    load();
  }, [load]);

  return { athletes, status, reload: load };
}

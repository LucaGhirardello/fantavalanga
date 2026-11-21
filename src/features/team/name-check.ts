import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

export type NameCheck = { taken: boolean; suggestions: string[] };

const FREE: NameCheck = { taken: false, suggestions: [] };

/** The key two names are compared by: capitals and spaces do not count (as on the server). */
export const nameKey = (name: string) => name.toLowerCase().replace(/\s+/g, '');

/**
 * Asks the server, a moment after typing stops, whether the team name is already taken
 * this season, with free names that look like it (unique names, 21/11/2026).
 * `recheck` forces a new question (e.g. after the server refused the name).
 */
export function useNameCheck(name: string, recheck = 0): NameCheck & { checking: boolean } {
  const [result, setResult] = useState<{ key: string; check: NameCheck } | null>(null);
  const key = nameKey(name);
  useEffect(() => {
    if (key.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      const { data, error } = await supabase.rpc('team_name_check', { p_name: name });
      // If the check cannot be done (offline, old server) the name counts as free:
      // creating the team still refuses a taken name.
      if (active) setResult({ key, check: error || !data ? FREE : (data as unknown as NameCheck) });
    }, 450);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, name, recheck]);
  if (key.length < 2) return { ...FREE, checking: false };
  if (!result || result.key !== key) return { ...FREE, checking: true };
  return { ...result.check, checking: false };
}

import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

// Photos already read, shared by every list (standings, leagues): team id → URL or null.
const cache = new Map<number, string | null>();

/** The photos of some teams (SPEC 5b, A8 and D1), read once from the public teams table. */
export function useTeamPhotos(teamIds: number[]): Map<number, string | null> {
  const key = [...new Set(teamIds)].sort((a, b) => a - b).join(',');
  const [, setVersion] = useState(0);
  useEffect(() => {
    const missing = key === '' ? [] : key.split(',').map(Number).filter((id) => !cache.has(id));
    if (missing.length === 0) return;
    let active = true;
    supabase
      .from('teams')
      .select('id, foto_url')
      .in('id', missing)
      .then(({ data, error }) => {
        // Before the A8 migration the column does not exist: no photos, initials for everyone.
        for (const id of missing) cache.set(id, null);
        if (!error) for (const row of data ?? []) cache.set(row.id, row.foto_url);
        if (active) setVersion((v) => v + 1);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return cache;
}

/** After the user changes their own photo. */
export function rememberTeamPhoto(teamId: number, url: string | null) {
  cache.set(teamId, url);
}

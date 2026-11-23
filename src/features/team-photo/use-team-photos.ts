import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

// Photos already read, shared by every list (standings, leagues): team id → URL or null,
// with the time they were read. They are read again after a few minutes, so a photo
// changed by a friend shows up without reloading the page (Luca, 23/11: "Ciao" without
// its photo in a tab opened earlier); a failed read is retried soon instead of leaving
// the initials for the whole session.
const FRESH_MS = 5 * 60_000;
const RETRY_MS = 30_000;
const cache = new Map<number, { url: string | null; until: number }>();
const urls = new Map<number, string | null>();

function remember(id: number, url: string | null, ms: number) {
  cache.set(id, { url, until: Date.now() + ms });
  urls.set(id, url);
}

/** The photos of some teams (SPEC 5b, A8 and D1), read from the public teams table. */
export function useTeamPhotos(teamIds: number[]): Map<number, string | null> {
  const key = [...new Set(teamIds)].sort((a, b) => a - b).join(',');
  const [, setVersion] = useState(0);
  useEffect(() => {
    const now = Date.now();
    const missing = key === '' ? [] : key.split(',').map(Number).filter((id) => (cache.get(id)?.until ?? 0) <= now);
    if (missing.length === 0) return;
    let active = true;
    // While the read is on its way, the old photo (if any) stays and nobody asks again.
    for (const id of missing) cache.set(id, { url: urls.get(id) ?? null, until: now + RETRY_MS });
    supabase
      .from('teams')
      .select('id, foto_url')
      .in('id', missing)
      .then(({ data, error }) => {
        if (error) return;
        for (const id of missing) remember(id, null, FRESH_MS);
        for (const row of data ?? []) remember(row.id, row.foto_url, FRESH_MS);
        if (active) setVersion((v) => v + 1);
      });
    return () => {
      active = false;
    };
  }, [key]);
  return urls;
}

/** After the user changes their own photo. */
export function rememberTeamPhoto(teamId: number, url: string | null) {
  remember(teamId, url, FRESH_MS);
}

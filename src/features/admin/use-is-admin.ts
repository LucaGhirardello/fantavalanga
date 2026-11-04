import { useEffect, useState } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

/**
 * True when the signed-in user has the admin role (null while checking).
 * Only decides what to show: the database (RLS) is what actually protects the data.
 */
export function useIsAdmin(): boolean | null {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [result, setResult] = useState<{ userId: string | null; admin: boolean } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase.rpc('is_admin').then(({ data }) => {
      if (active) setResult({ userId, admin: data === true });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return false;
  return result?.userId === userId ? result.admin : null;
}

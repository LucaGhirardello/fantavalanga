import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Runs an async loader on mount (and when `load` changes); keeps data, error and a reload.
 * With `refreshOnFocus`, loads again when the user comes back to the screen.
 */
export function useAsync<T>(load: () => Promise<T>, options: { refreshOnFocus?: boolean } = {}): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch
    reload();
  }, [reload]);

  const firstFocus = useRef(true);
  const refreshOnFocus = options.refreshOnFocus === true;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else if (refreshOnFocus) reload();
    }, [reload, refreshOnFocus]),
  );

  return { data, error, loading, reload };
}

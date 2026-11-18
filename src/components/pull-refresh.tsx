import { useState } from 'react';
import { RefreshControl } from 'react-native';

import { tapHaptic } from '@/lib/haptics';

/**
 * "Pull down to refresh" for a page's list (Apple's guidelines, 18/11): pass it to
 * <Screen refreshControl={…}>. The phone apps show the spinner; in the browser it does nothing.
 */
export function usePullRefresh(reload: () => Promise<unknown> | void) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    tapHaptic();
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };
  return <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor="#FFFFFF" />;
}

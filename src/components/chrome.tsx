import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

// Shared between the floating tab bar and the tab screens: the screens leave
// room for the bar and tell it to shrink while scrolling down (S3).

export interface ChromeValue {
  /** 0 = full tab bar, 1 = shrunk. */
  compact: SharedValue<number>;
  /** Bottom padding the screens need so the bar does not cover the content. */
  bottomSpace: number;
}

export const ChromeContext = createContext<ChromeValue | null>(null);

/** Null outside the tabs (stack screens, sheets). */
export function useChrome(): ChromeValue | null {
  return useContext(ChromeContext);
}

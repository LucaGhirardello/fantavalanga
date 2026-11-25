import { createContext, useContext } from 'react';

// Shared between the tab bar and the tab screens. Since 24/11 the bar is docked at the
// bottom (Apple's guidelines): the pages end above it, so they only add a little space.

export interface ChromeValue {
  /** Bottom padding the screens need below their content. */
  bottomSpace: number;
}

export const ChromeContext = createContext<ChromeValue | null>(null);

/** Null outside the tabs (stack screens, sheets). */
export function useChrome(): ChromeValue | null {
  return useContext(ChromeContext);
}

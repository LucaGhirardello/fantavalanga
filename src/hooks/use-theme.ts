import { createContext, useContext } from 'react';

import { Colors, type Palette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** A palette that replaces the light/dark one inside a part of the screen (glass panels, H1). */
export const PaletteOverride = createContext<Palette | null>(null);

export function useTheme(): Palette {
  const scheme = useColorScheme();
  return useContext(PaletteOverride) ?? Colors[scheme];
}

import { createContext, useContext, useMemo } from 'react';

import type { Palette } from '@/constants/theme';
import { PaletteOverride } from '@/hooks/use-theme';

/** True inside glass panels over a scene: cards blur what is behind them. */
export const GlassContext = createContext(false);
export const useGlass = () => useContext(GlassContext);

/** White text on frosted glass tinted with the scene's colour (sfondi.json "gl"). */
export function glassPalette(glass: string): Palette {
  return {
    text: '#FFFFFF',
    textSecondary: 'rgba(255, 255, 255, 0.78)',
    background: 'transparent',
    backgroundElement: glass,
    backgroundSelected: 'rgba(255, 255, 255, 0.2)',
    accent: '#FFFFFF',
    onAccent: '#0E2240',
    danger: '#FF8A80',
    success: '#7CF29A',
    highlight: '#FFFFFF',
    ice: '#8FD3F4',
    warning: '#FFC069',
    bar: 'rgba(14, 34, 64, 0.35)',
    barBorder: 'rgba(255, 255, 255, 0.28)',
    shade: 'rgba(0, 0, 0, 0.5)',
  };
}

/** Everything inside is drawn as glass over the scene (SPEC 5b, H1). */
export function Glass({ tint, children }: { tint: string; children: React.ReactNode }) {
  const palette = useMemo(() => glassPalette(tint), [tint]);
  return (
    <PaletteOverride.Provider value={palette}>
      <GlassContext.Provider value>{children}</GlassContext.Provider>
    </PaletteOverride.Provider>
  );
}

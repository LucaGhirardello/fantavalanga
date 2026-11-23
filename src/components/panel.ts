import { StyleSheet, type ViewStyle } from 'react-native';

import { useGlass } from '@/grafica/glass';
import { useTheme } from '@/hooks/use-theme';
import { webBlur } from '@/lib/web-style';

/**
 * The look of every panel over the scene (Luca, 23/11: "come «La tua squadra»"): the
 * scene's tint plus frosted glass, so the text reads better and the landscape less.
 * The Races tab keeps its light veil on purpose.
 */
export function usePanelStyle(): ViewStyle[] {
  const theme = useTheme();
  const glass = useGlass();
  return [
    { backgroundColor: theme.backgroundElement },
    ...(glass ? [webBlur, { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.barBorder }] : []),
  ];
}

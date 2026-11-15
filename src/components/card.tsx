import { StyleSheet, View, type ViewProps } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useGlass } from '@/grafica/glass';
import { useTheme } from '@/hooks/use-theme';
import { webBlur } from '@/lib/web-style';

interface CardProps extends ViewProps {
  onPress?: () => void;
  /** Kept for forms: a thin border around the white card. */
  outlined?: boolean;
}

/** A white rounded card on the grey page (S1); pressable when onPress is given. */
export function Card({ onPress, outlined, style, children, ...rest }: CardProps) {
  const theme = useTheme();
  const glass = useGlass();
  const boxStyle = [
    styles.card,
    { backgroundColor: theme.backgroundElement },
    // Over a scene (H1): frosted glass with a thin light edge.
    glass && [webBlur, { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.barBorder }],
    outlined && { borderWidth: StyleSheet.hairlineWidth, borderColor: theme.barBorder },
    style,
  ];
  if (!onPress) {
    return (
      <View style={boxStyle} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={boxStyle} {...rest}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.one,
  },
});

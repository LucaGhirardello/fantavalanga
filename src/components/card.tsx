import { StyleSheet, View, type ViewProps } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CardProps extends ViewProps {
  onPress?: () => void;
  /** Kept for forms: a thin border around the white card. */
  outlined?: boolean;
}

/** A white rounded card on the grey page (S1); pressable when onPress is given. */
export function Card({ onPress, outlined, style, children, ...rest }: CardProps) {
  const theme = useTheme();
  const boxStyle = [
    styles.card,
    { backgroundColor: theme.backgroundElement },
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

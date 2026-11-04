import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CardProps extends ViewProps {
  onPress?: () => void;
}

/** A rounded box on the element background; pressable when onPress is given. */
export function Card({ onPress, style, children, ...rest }: CardProps) {
  const theme = useTheme();
  const boxStyle = [styles.card, { backgroundColor: theme.backgroundElement }, style];
  if (!onPress) {
    return (
      <View style={boxStyle} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [boxStyle, pressed && styles.pressed]}
      {...rest}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});

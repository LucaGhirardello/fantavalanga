import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface CardProps extends ViewProps {
  onPress?: () => void;
  /** Page background with a border: for forms, so inputs and chips stand out. */
  outlined?: boolean;
}

/** A rounded box on the element background; pressable when onPress is given. */
export function Card({ onPress, outlined, style, children, ...rest }: CardProps) {
  const theme = useTheme();
  const boxStyle = [
    styles.card,
    outlined
      ? { backgroundColor: theme.background, borderWidth: 1, borderColor: theme.backgroundSelected }
      : { backgroundColor: theme.backgroundElement, borderWidth: 1, borderColor: theme.backgroundSelected },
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
    borderRadius: 14,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  pressed: {
    opacity: 0.7,
  },
});

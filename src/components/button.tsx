import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  loading?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled, loading }: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const color = primary ? theme.onAccent : theme.accent;
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.button, { backgroundColor: primary ? theme.accent : theme.backgroundElement }, disabled && styles.dimmed]}>
      {/* The label stays while saving (S7: no spinners), with a small snowball beside it. */}
      <View style={styles.row}>
        <ThemedText type="smallBold" style={[styles.label, { color }]}>
          {label}
        </ThemedText>
        {loading && <Snowball compact />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MinTouch + 6,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  label: {
    fontSize: 17,
    lineHeight: 22,
    textAlign: 'center',
  },
  dimmed: {
    opacity: 0.45,
  },
});

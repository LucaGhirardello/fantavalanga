import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Our wordmark: a snowflake, "Fanta" light and "VALANGA" bold. */
export function Wordmark({ size = 18 }: { size?: number }) {
  const theme = useTheme();
  const [first, rest] = [strings.appName.slice(0, 5), strings.appName.slice(5)];
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel={strings.appName}>
      <Ionicons name="snow" size={size} color={theme.accent} />
      <ThemedText style={[styles.light, { fontSize: size, lineHeight: size * 1.3 }]}>{first}</ThemedText>
      <ThemedText style={[styles.bold, { fontSize: size, lineHeight: size * 1.3, color: theme.highlight }]}>
        {rest.toUpperCase()}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  light: {
    fontWeight: 300,
    letterSpacing: 0.5,
  },
  bold: {
    fontWeight: 800,
    letterSpacing: 1.5,
  },
});

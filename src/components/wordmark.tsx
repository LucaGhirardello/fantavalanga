import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const LOGO = require('../../assets/images/icon.png');

/** Our wordmark: the logo (proposal 1, 16/11), "Fanta" light and "VALANGA" bold. */
export function Wordmark({ size = 18 }: { size?: number }) {
  const theme = useTheme();
  const [first, rest] = [strings.appName.slice(0, 5), strings.appName.slice(5)];
  return (
    <View style={styles.wordmark} accessibilityRole="header" accessibilityLabel={strings.appName}>
      <Image source={LOGO} style={{ width: size * 1.5, height: size * 1.5, borderRadius: size * 0.34 }} accessibilityIgnoresInvertColors />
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
    gap: Spacing.one + 2,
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

import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { strings } from '@/constants/strings';
import { BrandFonts, Spacing } from '@/constants/theme';

const LOGO = require('../../assets/images/icon.png');

/** The wordmark's font, bundled with the app (loaded in the root layout, no Google link). */
export const BRAND_FONT = BrandFonts.semibold;

/**
 * Colours of the two parts of the name (Luca, 11/12/2026). "dark": on night blue and dark
 * backgrounds, ice blue and white (version n. 1). "light": on light backgrounds, deeper
 * blue and night blue (proposal 8, provisional until Luca chooses).
 */
export const WORDMARK_COLORS = {
  dark: { first: '#8FD3F4', rest: '#FFFFFF' },
  light: { first: '#5AAFDD', rest: '#0E2240' },
} as const;

type Tone = keyof typeof WORDMARK_COLORS;

/**
 * The name alone, "Fanta" + "Valanga" in two colours, in Fredoka SemiBold. Every screen
 * with the name sits on the scene (dark sky, white text), so "dark" unless told otherwise.
 */
export function WordmarkText({ size = 18, tone = 'dark' }: { size?: number; tone?: Tone }) {
  const c = WORDMARK_COLORS[tone];
  const [first, rest] = [strings.appName.slice(0, 5), strings.appName.slice(5)];
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={strings.appName}
      style={[styles.text, { fontSize: size, lineHeight: size * 1.25, letterSpacing: -0.01 * size }]}>
      <Text style={{ color: c.first }}>{first}</Text>
      <Text style={{ color: c.rest }}>{rest}</Text>
    </Text>
  );
}

/** Our wordmark: the logo (version D, 11/12) and the name. */
export function Wordmark({ size = 18, tone }: { size?: number; tone?: Tone }) {
  return (
    <View style={styles.wordmark}>
      <Image source={LOGO} style={{ width: size * 1.5, height: size * 1.5, borderRadius: size * 0.34 }} accessibilityIgnoresInvertColors />
      <WordmarkText size={size} tone={tone} />
    </View>
  );
}

const styles = StyleSheet.create({
  wordmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  text: {
    fontFamily: BRAND_FONT,
  },
});

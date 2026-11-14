import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { useTheme } from '@/hooks/use-theme';

/**
 * A bib number that cannot be mistaken for a position: a small "PETT." over the
 * number, in an outlined tag (on 14/11 a "1" at the top of the start list looked
 * like the winner).
 */
export function Bib({ value, highlight }: { value: number | null; highlight?: boolean }) {
  const theme = useTheme();
  const color = highlight ? theme.onAccent : theme.text;
  return (
    <View
      accessible
      accessibilityLabel={value ? strings.race.bib(value) : undefined}
      style={[styles.bib, { borderColor: highlight ? theme.accent : theme.backgroundSelected, backgroundColor: highlight ? theme.accent : 'transparent' }]}>
      <ThemedText style={[styles.label, { color: highlight ? theme.onAccent : theme.textSecondary }]}>{strings.race.bibShort}</ThemedText>
      <ThemedText type="smallBold" style={[styles.number, { color }]}>
        {value ?? '–'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  bib: {
    minWidth: 40,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  label: {
    fontSize: 8,
    lineHeight: 10,
    fontWeight: 700,
    letterSpacing: 0.4,
  },
  number: {
    fontSize: 15,
    lineHeight: 18,
  },
});

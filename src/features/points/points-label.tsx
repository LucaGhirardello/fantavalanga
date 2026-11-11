import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { LabelKind } from './breakdown';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

interface Props {
  code: string;
  text: string;
  points: number;
  kind: LabelKind;
  rank?: number | null;
  raceId?: number;
  /** Post or video of a jury bonus. */
  url?: string;
}

/**
 * A coloured label in the points (B5): position, captain ×2, bonus (green),
 * jury bonus, malus (red). A tap shows what it means and links to the result or the post.
 */
export function PointsLabel({ code, text, points, kind, rank, raceId, url }: Props) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const colour = { position: theme.accent, captain: '#B7860B', bonus: theme.success, jury: theme.success, malus: theme.danger }[kind];
  const filled = kind === 'captain' || kind === 'jury';
  const label = kind === 'position' && rank ? `${rank}° ${signed(points)}` : `${text} ${signed(points)}`;
  const t = strings.points;
  const explain = strings.scoreExplain[code] ?? (kind === 'jury' ? t.juryExplain : kind === 'position' ? strings.scoreExplain.BASE : '');

  return (
    <View style={open && styles.openBox}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${text}, ${signed(points)} punti`}
        onPress={() => setOpen(!open)}
        style={[styles.label, { borderColor: colour, backgroundColor: filled ? colour : 'transparent' }]}>
        <ThemedText type="footnote" style={{ color: filled ? '#FFFFFF' : colour, fontWeight: 600 }}>
          {kind === 'jury' ? '⭐ ' : ''}
          {label}
        </ThemedText>
      </PressableScale>
      {open && (
        <View style={[styles.explain, { backgroundColor: theme.backgroundSelected }]}>
          <ThemedText type="footnote">{explain}</ThemedText>
          {url ? (
            <ThemedText type="footnote" themeColor="accent" accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={styles.link}>
              {t.seePost}
            </ThemedText>
          ) : null}
          {raceId !== undefined && (
            <ThemedText
              type="footnote"
              themeColor="accent"
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/race', params: { id: String(raceId) } })}
              style={styles.link}>
              {t.seeResult}
            </ThemedText>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minHeight: 26,
    justifyContent: 'center',
  },
  openBox: {
    width: '100%',
    gap: Spacing.one,
  },
  explain: {
    borderRadius: 10,
    padding: Spacing.two,
    gap: Spacing.one,
  },
  link: {
    fontWeight: 600,
    paddingVertical: Spacing.one,
  },
});

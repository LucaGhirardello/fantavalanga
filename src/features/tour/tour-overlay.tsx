import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { TOUR_STEPS, useTour } from './tour-context';

const t = strings.tour;
const SHADE = 'rgba(0, 0, 0, 0.72)';
// The spotlight is a circle with a huge border: the border is the shade around it.
const BORDER = 3000;

/** Darkens the screen except the section being explained, with its description. */
export function TourOverlay() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const { step, targets, next, stop } = useTour();
  if (!step) return null;

  const target = targets[step];
  const last = TOUR_STEPS.indexOf(step) === TOUR_STEPS.length - 1;
  const copy = t.steps[step];

  // Without a measured target (should not happen) the card is shown centered on the shade.
  const cx = target ? target.x + target.width / 2 : width / 2;
  const cy = target ? target.y + target.height / 2 : -1000;
  const radius = target ? Math.max(target.width, target.height) / 2 + 14 : 0;
  const below = cy < height / 2;
  const cardWidth = Math.min(340, width - 2 * Spacing.three);
  const cardLeft = Math.min(Math.max(cx - cardWidth / 2, Spacing.three), width - cardWidth - Spacing.three);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {target ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: cx - radius - BORDER,
            top: cy - radius - BORDER,
            width: 2 * (radius + BORDER),
            height: 2 * (radius + BORDER),
            borderRadius: radius + BORDER,
            borderWidth: BORDER,
            borderColor: SHADE,
          }}
        />
      ) : (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: SHADE }]} />
      )}
      {/* Taps anywhere go to the next step; the highlighted section is not pressed. */}
      <Pressable accessibilityRole="button" accessibilityLabel={t.next} style={StyleSheet.absoluteFill} onPress={next} />
      <View
        style={[
          styles.card,
          { backgroundColor: theme.background, width: cardWidth, left: cardLeft },
          target
            ? below
              ? { top: cy + radius + Spacing.three }
              : { bottom: height - (cy - radius) + Spacing.three }
            : { top: height / 3 },
        ]}>
        <ThemedText type="smallBold" style={styles.center}>
          {copy.title}
        </ThemedText>
        <ThemedText type="small" style={styles.center}>
          {copy.text}
        </ThemedText>
        <View style={styles.actions}>
          {!last && (
            <ThemedText type="small" themeColor="textSecondary" onPress={stop}>
              {t.skip}
            </ThemedText>
          )}
          <View style={styles.flex} />
          <Button label={last ? t.done : t.next} onPress={next} />
        </View>
        <View style={styles.dots}>
          {TOUR_STEPS.map((s) => (
            <View key={s} style={[styles.dot, { backgroundColor: s === step ? theme.accent : theme.backgroundSelected }]} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    borderRadius: 14,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.one,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

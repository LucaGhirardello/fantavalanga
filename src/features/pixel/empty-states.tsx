import { useCallback } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useFrame, pixelStyles } from '@/components/pixel';
import { PixelCanvas } from '@/components/pixel-canvas';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { DUSK, useDusk } from '@/features/team/pixel-team';

import {
  CHAIR,
  CHAIRLIFT,
  drawChair,
  drawChairliftBackground,
  drawLiftie,
  drawPiste,
  drawPisteBackground,
  drawSnowcat,
  PISTE,
  SNOWCAT_CYCLE,
  snowcatAt,
} from './scenes';

const t = strings.empty;

/** Whole-number zoom so a 74-pixel-wide scene is about 220 points wide. */
function useSceneScale() {
  const { width } = useWindowDimensions();
  return Math.max(2, Math.min(4, Math.floor(Math.min(width - 32, 300) / 74)));
}

const drawLiftieUp = (px: Parameters<typeof drawLiftie>[0]) => drawLiftie(px, true);
const drawLiftieDown = (px: Parameters<typeof drawLiftie>[0]) => drawLiftie(px, false);

/** No league yet: a six-seat chairlift swinging with a single skier, the liftie waving "RIEMPITE!". */
export function ChairliftScene() {
  const s = useSceneScale();
  const dusk = useDusk();
  // 8 frames a second, like the prototype; frame 0 is the still scene.
  const f = useFrame(10_000, 125);
  const angle = Math.round(Math.sin(f / 4) * 0.1 * 40) / 40;
  const up = Math.floor(f / 3) % 2 === 0;
  return (
    <View style={[styles.frame, { width: CHAIRLIFT.width * s, height: CHAIRLIFT.height * s }]} accessibilityRole="image" accessibilityLabel={t.chairliftLabel}>
      <PixelCanvas width={CHAIRLIFT.width} height={CHAIRLIFT.height} scale={s} draw={drawChairliftBackground} />
      {dusk && <View style={[StyleSheet.absoluteFill, { backgroundColor: DUSK }]} />}
      <View
        style={{
          position: 'absolute',
          left: (31 - 23) * s,
          top: 10 * s,
          transformOrigin: `${23 * s}px 0px`,
          transform: [{ rotate: `${angle}rad` }],
        }}>
        <PixelCanvas width={CHAIR.width} height={CHAIR.height} scale={s} draw={drawChair} />
      </View>
      <View style={StyleSheet.absoluteFill}>
        <PixelCanvas width={CHAIRLIFT.width} height={CHAIRLIFT.height} scale={s} draw={up ? drawLiftieUp : drawLiftieDown} />
      </View>
      <View style={[styles.bubble, { right: 2 * s, top: 30 * s }]}>
        <Text style={[pixelStyles.font, styles.bubbleText]}>{t.fillUp}</Text>
      </View>
    </View>
  );
}

/** No points yet: a red snowcat grooming the slope, then a perfect slope for a while. */
export function SnowcatScene() {
  const s = useSceneScale();
  const dusk = useDusk();
  const f = useFrame(SNOWCAT_CYCLE * 1000, 110);
  // Frame 0 ("Reduce motion"): the perfect, groomed slope.
  const cat = f === 0 ? null : snowcatAt(f);
  const draw = useCallback(
    (px: Parameters<typeof drawPiste>[0]) => {
      drawPiste(px, cat === null ? PISTE.width : cat);
      if (cat !== null) drawSnowcat(px, cat, f);
    },
    [cat, f],
  );
  return (
    <View style={[styles.frame, { width: PISTE.width * s, height: PISTE.height * s }]} accessibilityRole="image" accessibilityLabel={t.snowcatLabel}>
      <PixelCanvas width={PISTE.width} height={PISTE.height} scale={s} draw={drawPisteBackground} />
      {dusk && <View style={[StyleSheet.absoluteFill, { backgroundColor: DUSK }]} />}
      <View style={StyleSheet.absoluteFill}>
        <PixelCanvas width={PISTE.width} height={PISTE.height} scale={s} draw={draw} />
      </View>
      {dusk && <View style={[StyleSheet.absoluteFill, styles.snowDim]} />}
    </View>
  );
}

/** Empty screen: the scene, a title, a line of text and an optional action. */
export function EmptyState({ scene, title, text, children }: { scene: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      {scene}
      <ThemedText type="subtitle" style={styles.center}>
        {title}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {text}
      </ThemedText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // The scenes sit in rounded frames like the app's cards (Luca, 12/11).
  frame: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  snowDim: {
    backgroundColor: 'rgba(8, 16, 40, 0.18)',
  },
  bubble: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#0E2240',
    paddingHorizontal: 5,
    paddingVertical: 4,
    shadowColor: '#0E2240',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  bubbleText: {
    fontSize: 7,
    lineHeight: 9,
    color: '#0E2240',
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  center: {
    textAlign: 'center',
  },
});

// Illustrated empty screens (SPEC 5b, E4 of 16/11): the chairlift with a lonely
// skier (no league yet) and the red snowcat grooming the slope (no points yet).

import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { Illustration } from '@/grafica/illustration';
import {
  CHAIR_PIVOT,
  chairliftBackground,
  chairSkierSvg,
  chairSvg,
  EMPTY_SCENE,
  pisteBackground,
  snowcatSvg,
  snowcatX,
} from '@/grafica/scenes';

const t = strings.empty;
const CHAIR_BG = chairliftBackground();
const CHAIR = chairSvg();
const CHAIR_SKIER = chairSkierSvg();
const PISTE_BG = pisteBackground();

/** About 260 points wide, less on small phones; the scene keeps its proportions. */
function useSceneSize() {
  const { width } = useWindowDimensions();
  const w = Math.min(280, width - Spacing.three * 4);
  return { width: w, height: Math.round((w * EMPTY_SCENE.height) / EMPTY_SCENE.width) };
}

const pivot = `${(CHAIR_PIVOT.x / EMPTY_SCENE.width) * 100}% ${(CHAIR_PIVOT.y / EMPTY_SCENE.height) * 100}%`;

/** No league yet: a six-seat chairlift swinging, one skier looking around, five empty seats. */
export function ChairliftScene() {
  const size = useSceneSize();
  const reduceMotion = useReducedMotion();
  const swing = useSharedValue(0);
  const look = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    swing.set(withRepeat(withSequence(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), withTiming(-1, { duration: 1500, easing: Easing.inOut(Easing.sin) })), -1, true));
    look.set(
      withRepeat(
        withSequence(withTiming(0, { duration: 1600 }), withTiming(1, { duration: 400 }), withTiming(1, { duration: 1600 }), withTiming(0, { duration: 400 })),
        -1,
      ),
    );
  }, [swing, look, reduceMotion]);
  const chairStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value * 3}deg` }] }));
  const lookStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (-look.value * 1.5 * 1.65 * size.width) / EMPTY_SCENE.width }] }));
  return (
    <View style={[styles.frame, size]} accessibilityRole="image" accessibilityLabel={t.chairliftLabel}>
      <Illustration xml={CHAIR_BG} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: pivot }, chairStyle]}>
        <Illustration xml={CHAIR} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, lookStyle]}>
          <Illustration xml={CHAIR_SKIER} style={StyleSheet.absoluteFill} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** One pass of the snowcat (about 7.6 s), then the groomed slope rests and it starts again. */
const PASS_MS = 7600;

/** No points yet: the red snowcat crosses the slope, fresh snow ahead, corduroy behind. */
export function SnowcatScene() {
  const size = useSceneSize();
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState(reduceMotion ? 0.99 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const step = () => {
      const now = Date.now();
      // About 30 frames a second is plenty for a snowcat.
      if (now - last > 33) {
        last = now;
        setPhase(((now - start) % PASS_MS) / PASS_MS);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion]);
  const x = snowcatX(phase);
  const opacity = phase > 0.94 ? (1 - phase) / 0.06 : 1;
  const xml = useMemo(() => snowcatSvg(x, reduceMotion ? 1 : opacity, !reduceMotion), [x, opacity, reduceMotion]);
  return (
    <View style={[styles.frame, size]} accessibilityRole="image" accessibilityLabel={t.snowcatLabel}>
      <Illustration xml={PISTE_BG} style={StyleSheet.absoluteFill} />
      <Illustration xml={xml} style={StyleSheet.absoluteFill} />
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
  frame: {
    borderRadius: Radius.card,
    overflow: 'hidden',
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

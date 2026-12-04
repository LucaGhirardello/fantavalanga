// Illustrated empty screens (SPEC 5b, E4 of 16/11): the chairlift with a lonely
// skier (no league yet) and the red snowcat grooming the slope (no points yet).

import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { chairliftFrame } from '@/grafica/chairlift';
import { Illustration } from '@/grafica/illustration';
import { EMPTY_SCENE, pisteBackground, snowcatSvg, snowcatX, startGateScene } from '@/grafica/scenes';

const t = strings.empty;
const PISTE_BG = pisteBackground();

/**
 * About 260 points wide, less on small phones; the scene keeps its proportions.
 * `fit`: the scene shrinks so that the whole empty page (title, text, buttons) stays
 * above the tab bar without scrolling (Luca, 21/11: the button went under the tabs).
 */
function useSceneSize(fit = false) {
  const { width, height } = useWindowDimensions();
  const ratio = EMPTY_SCENE.width / EMPTY_SCENE.height;
  const room = fit ? Math.max(150, height - FIT_RESERVE) * ratio : Infinity;
  const w = Math.round(Math.min(280, width - Spacing.three * 4, room));
  return { width: w, height: Math.round((w * EMPTY_SCENE.height) / EMPTY_SCENE.width) };
}

/** Points of a tab page that are not the scene: header, large title, text, buttons, tab bar. */
const FIT_RESERVE = 410;

// Each chairlift frame is a whole new drawing: about 25 a second in the browser is
// smooth, fewer on phones where every frame is parsed again.
const CHAIR_FRAME_MS = Platform.OS === 'web' ? 40 : 70;
const CHAIR_STILL = chairliftFrame(0, true);

/** No league yet: the six-seat chair seen from the side, one skier on the nearest seat and
 * five empty seats behind him; pylons with their sheave trains pass by (approved 16/11). */
export function ChairliftScene({ fit = false }: { fit?: boolean }) {
  const size = useSceneSize(fit);
  const reduceMotion = useReducedMotion();
  // Tabs stay open in the background: draw new frames only while this page is the one shown
  // (04/12: every frame is a new SVG to read, which slowed down the whole app on phones).
  const focused = useIsFocused();
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (reduceMotion || !focused) return;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const step = () => {
      const now = Date.now();
      if (now - last > CHAIR_FRAME_MS) {
        last = now;
        setTime((now - start) / 1000);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion, focused]);
  const xml = useMemo(() => (reduceMotion ? CHAIR_STILL : chairliftFrame(time)), [time, reduceMotion]);
  return (
    <View style={[styles.frame, size]} accessibilityRole="image" accessibilityLabel={t.chairliftLabel}>
      <Illustration xml={xml} style={StyleSheet.absoluteFill} />
    </View>
  );
}

const GATE_STILL = startGateScene(0, true);

/** No team yet (Leagues): the empty start gate at the top of the slope, waiting for you. */
export function StartGateScene({ fit = false }: { fit?: boolean }) {
  const size = useSceneSize(fit);
  const reduceMotion = useReducedMotion();
  // Tabs stay open in the background: draw new frames only while this page is the one shown
  // (04/12: every frame is a new SVG to read, which slowed down the whole app on phones).
  const focused = useIsFocused();
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (reduceMotion || !focused) return;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const step = () => {
      const now = Date.now();
      if (now - last > 60) {
        last = now;
        setTime((now - start) / 1000);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion, focused]);
  const xml = useMemo(() => (reduceMotion ? GATE_STILL : startGateScene(time)), [time, reduceMotion]);
  return (
    <View style={[styles.frame, size]} accessibilityRole="image" accessibilityLabel={strings.leagues.gateLabel}>
      <Illustration xml={xml} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** One pass of the snowcat (about 7.6 s), then the groomed slope rests and it starts again. */
const PASS_MS = 7600;
const SNOWCAT_FRAME_MS = Platform.OS === 'web' ? 33 : 66;

/** No points yet: the red snowcat crosses the slope, fresh snow ahead, corduroy behind. */
export function SnowcatScene() {
  const size = useSceneSize();
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const [phase, setPhase] = useState(reduceMotion ? 0.99 : 0);
  useEffect(() => {
    if (reduceMotion || !focused) return;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const step = () => {
      const now = Date.now();
      // About 30 frames a second on the web, 15 in the apps, is plenty for a snowcat.
      if (now - last > SNOWCAT_FRAME_MS) {
        last = now;
        setPhase(((now - start) % PASS_MS) / PASS_MS);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [reduceMotion, focused]);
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

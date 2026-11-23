import { useIsFocused } from 'expo-router';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { useScene } from './scene-context';
import { SCENES } from './sfondi.generated';

/**
 * Light over the scene: dawn on race mornings, darker at night (H1). No pink any more when
 * first in a league (Luca, 23/11: "colore strano"); `leader` is kept for the callers.
 */
export function skyTint(hour: number, raceDay: boolean, _leader: boolean, shade = 0.12): string {
  if (hour >= 18 || hour < 6) return 'rgba(8, 16, 40, 0.42)';
  if (raceDay && hour < 9) return 'rgba(255, 160, 90, 0.2)';
  return `rgba(8, 20, 48, ${shade})`;
}

interface Props {
  raceDay?: boolean;
  leader?: boolean;
  /** Darker shade for pages with more text (all tabs but the Team screen). */
  shade?: number;
  snow?: boolean;
  /** Another scene than this week's (e.g. the venue of the race chosen in the standings). */
  sceneKey?: string | null;
}

/**
 * The scene of this week (SPEC 5b, H2), covering the screen, with falling snow and a
 * light shade so the white text stays readable. Behind every tab since 16/11 (Luca).
 */
export function SceneBackdrop({ raceDay = false, leader = false, shade = 0.12, snow = true, sceneKey }: Props) {
  const week = useScene();
  const scene = sceneKey && SCENES[sceneKey] ? { info: SCENES[sceneKey] } : week;
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  // Snow falls only on the tab being looked at.
  const focused = useIsFocused();
  const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false }));
  return (
    // Dark night-blue base and no fade-in: while a tab's picture is decoded the screen stays
    // dark instead of flashing white (Luca, 21/11/2026: "tutto molto smooth").
    <View style={[StyleSheet.absoluteFill, styles.base]} pointerEvents="none">
      <Image source={scene.info.image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={0} cachePolicy="memory-disk" accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: skyTint(hour, raceDay, leader, shade) }]} />
      {snow && focused && !reduceMotion && Array.from({ length: 16 }, (_, i) => <Flake key={i} i={i} width={width} height={height} />)}
    </View>
  );
}

function Flake({ i, width, height }: { i: number; width: number; height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay((i * 1300) % 9000, withRepeat(withTiming(1, { duration: 7000 + (i % 5) * 1600, easing: Easing.linear }), -1)));
  }, [y, i]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -10 + y.value * (height + 20) }, { translateX: y.value * 24 }] }));
  const size = 3 + (i % 2);
  return <Animated.View style={[styles.flake, { left: (i * 47) % width, width: size, height: size, borderRadius: size, opacity: 0.45 + (i % 3) * 0.2 }, style]} />;
}

export const SCENE_BASE = '#0E2240';

const styles = StyleSheet.create({
  base: { backgroundColor: SCENE_BASE },
  flake: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#FFFFFF',
  },
});

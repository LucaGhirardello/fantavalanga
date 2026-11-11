import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { BASE_SKIER, NATION_SPRITES } from '@/constants/pixel.generated';

// Pixel-art placeholders (SPEC 5b): sprite strips shown one frame at a time,
// always scaled by whole numbers and without smoothing.

/** No smoothing when scaling, on the web (the phone apps scale the small PNGs as they are). */
export const pixelated: ImageStyle = Platform.OS === 'web' ? ({ imageRendering: 'pixelated' } as ImageStyle) : {};

// One timer for every sprite on screen, ticking every 30 ms.
const TICK = 30;
const listeners = new Set<(now: number) => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(listener: (now: number) => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    const now = Date.now();
    listeners.forEach((l) => l(now));
  }, TICK);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Current frame of a looping animation; frame 0 (a still scene) with "Reduce motion". */
export function useFrame(frames: number, frameMs: number, paused = false): number {
  const reduceMotion = useReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (reduceMotion || paused) return;
    return subscribe((now) => setFrame(Math.floor(now / frameMs) % frames));
  }, [frames, frameMs, paused, reduceMotion]);
  return reduceMotion || paused ? 0 : frame;
}

interface StripProps {
  source: number;
  /** Size of one frame in image pixels. */
  width: number;
  height: number;
  frames: number;
  frameMs: number;
  /** Whole-number zoom. */
  scale?: number;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** One frame of a horizontal sprite strip, cropped by a window. */
export function SpriteStrip({ source, width, height, frames, frameMs, scale = 1, paused, style }: StripProps) {
  const frame = useFrame(frames, frameMs, paused);
  const s = Math.max(1, Math.round(scale));
  return (
    <View style={[{ width: width * s, height: height * s, overflow: 'hidden' }, style]} importantForAccessibility="no-hide-descendants">
      <Image
        source={source}
        contentFit="fill"
        style={[{ width: width * frames * s, height: height * s, transform: [{ translateX: -frame * width * s }] }, pixelated]}
      />
    </View>
  );
}

/** The skier (8 frames of 44x56 in ~0.96 s): Luca's red one, or a nation's, gold helmet for the captain. */
export function Skier({ nation, captain, scale = 1, paused, style }: { nation?: string | null; captain?: boolean; scale?: number; paused?: boolean; style?: StyleProp<ViewStyle> }) {
  const sprites = nation ? NATION_SPRITES[nation] : undefined;
  const source = sprites ? (captain ? sprites.captain : sprites.skier) : BASE_SKIER;
  return <SpriteStrip source={source} width={44} height={56} frames={8} frameMs={120} scale={scale} paused={paused} style={style} />;
}

/** A nation's waving flag (2 frames of 16x14 in ~0.6 s). */
export function PixelFlag({ nation, scale = 2, style }: { nation: string; scale?: number; style?: StyleProp<ViewStyle> }) {
  const sprites = NATION_SPRITES[nation];
  if (!sprites) return <View style={[{ width: 16 * scale, height: 14 * scale }, style]} />;
  return <SpriteStrip source={sprites.flag} width={16} height={14} frames={2} frameMs={300} scale={scale} style={style} />;
}

/** Pixel font (Press Start 2P), loaded in the root layout. */
export const PIXEL_FONT = 'PressStart2P';

export const pixelStyles = StyleSheet.create({
  font: {
    fontFamily: PIXEL_FONT,
    letterSpacing: 0,
  },
});

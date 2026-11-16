import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { strings } from '@/constants/strings';
import { Illustration } from '@/grafica/illustration';
import { LOADER, loaderSvg } from '@/grafica/scenes';
import { useTheme } from '@/hooks/use-theme';

const LOADER_ANIMATED = loaderSvg();
const LOADER_STILL = loaderSvg(true);
const LOADER_SLOPE = loaderSvg('slope');
const SCENE_WIDTH = 180;

const WIDTH = 120;
const BALL = 22;

/**
 * Loading (S7, definitive since 16/11): the snowball that rolls and grows down the
 * slope, from assets/grafica/disegni. Replaces spinners and grey placeholders; with
 * "Reduce motion" the scene stands still. Inside buttons (compact) only the ball rolls.
 */
export function Snowball({ compact = false }: { compact?: boolean }) {
  if (!compact) return <SnowSlope />;
  return <RollingBall />;
}

function SnowSlope() {
  const reduceMotion = useReducedMotion();
  // The phone apps do not play SVG animations: there the ball rolls as an animated view.
  const native = Platform.OS !== 'web' && !reduceMotion;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={strings.loading} style={styles.scene}>
      <Illustration xml={reduceMotion ? LOADER_STILL : native ? LOADER_SLOPE : LOADER_ANIMATED} style={StyleSheet.absoluteFill} />
      {native && <RollingDownhill />}
    </View>
  );
}

/** Same path as the SVG animation: from (-30, 52) to (320, 101), growing from 0.5 to 1.2, two turns, 2.4 s. */
function RollingDownhill() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1));
    return () => cancelAnimation(t);
  }, [t]);
  const k = SCENE_WIDTH / LOADER.width;
  const r = 12 * k;
  const style = useAnimatedStyle(() => {
    const x = (-30 + 350 * t.value) * k;
    const y = (52 + 49 * t.value - 12) * k;
    return { transform: [{ translateX: x - r }, { translateY: y - r }, { scale: 0.5 + 0.7 * t.value }, { rotate: `${720 * t.value}deg` }] };
  });
  return <Animated.View style={[styles.downhillBall, { width: r * 2, height: r * 2, borderRadius: r }, style]} />;
}

function RollingBall({ compact = true }: { compact?: boolean }) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);

  useEffect(() => {
    t.set(withRepeat(withTiming(1, { duration: reduceMotion ? 900 : 1600, easing: Easing.inOut(Easing.quad) }), -1, reduceMotion));
    return () => cancelAnimation(t);
  }, [t, reduceMotion]);

  const width = compact ? WIDTH / 2 : WIDTH;
  const ball = compact ? BALL / 1.6 : BALL;

  const ballStyle = useAnimatedStyle(() => {
    if (reduceMotion) return { opacity: 0.4 + 0.6 * t.value, transform: [{ translateX: (width - ball) / 2 }] };
    const scale = 0.6 + 0.4 * t.value;
    const distance = (width - ball) * t.value;
    return {
      opacity: t.value > 0.92 ? (1 - t.value) / 0.08 : 1,
      transform: [
        { translateX: distance },
        { translateY: (ball * (1 - scale)) / 2 },
        { rotate: `${(distance / (Math.PI * ball)) * 360}deg` },
        { scale },
      ],
    };
  });

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={strings.loading}
      style={{ width, height: ball + 6 }}>
      <Animated.View
        style={[
          styles.ball,
          { width: ball, height: ball, borderRadius: ball / 2, backgroundColor: '#FFFFFF', borderColor: theme.backgroundSelected },
          ballStyle,
        ]}>
        {/* A dimple, so the rolling shows. */}
        <View style={[styles.dimple, { backgroundColor: theme.backgroundSelected, width: ball / 4, height: ball / 4, borderRadius: ball / 8 }]} />
      </Animated.View>
      <View style={[styles.snow, { backgroundColor: theme.backgroundSelected }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  downhillBall: {
    position: 'absolute',
    left: 0,
    top: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#C9D6EA',
  },
  scene: {
    width: SCENE_WIDTH,
    height: (SCENE_WIDTH * LOADER.height) / LOADER.width,
    borderRadius: 16,
    overflow: 'hidden',
  },
  ball: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderWidth: 1.5,
  },
  dimple: {
    position: 'absolute',
    top: '22%',
    left: '22%',
  },
  snow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    borderRadius: 2,
  },
});

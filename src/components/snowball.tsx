import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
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
import { useTheme } from '@/hooks/use-theme';

const WIDTH = 120;
const BALL = 22;

/**
 * Loading placeholder (S7): a snowball rolling along a strip of snow, growing
 * as it goes. Replaces spinners; with "Reduce motion" it just pulses.
 */
export function Snowball({ compact = false }: { compact?: boolean }) {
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

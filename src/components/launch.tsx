import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Skier } from '@/components/pixel';
import { strings } from '@/constants/strings';

const NIGHT = '#0E2240';
const ICE = '#8FD3F4';
/** Whole animation, under a second (SPEC 5b, F6). */
const TOTAL_MS = 900;

/** Pages that must show their text at once (privacy pages, opened by Facebook and others). */
const SKIP = ['/privacy', '/eliminazione-dati'];

/**
 * Launch animation, a placeholder until Luca draws the real one (SPEC 5b, F6): the
 * pixel skier shoots across a night-blue screen and the name appears; then the
 * screen fades away. Shown once each time the app starts; the app loads behind it.
 */
export function Launch() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !SKIP.includes(pathname));
  const x = useSharedValue(-1);
  const name = useSharedValue(0);

  useEffect(() => {
    if (!visible) return;
    if (!reduceMotion) {
      x.set(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.cubic) }));
      name.set(withDelay(250, withTiming(1, { duration: 300 })));
    } else name.set(1);
    const id = setTimeout(() => setVisible(false), reduceMotion ? 400 : TOTAL_MS - 200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, at start
  }, []);

  const skierStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 220 }] }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateY: (1 - name.value) * 8 }] }));

  if (!visible) return null;
  return (
    <Animated.View exiting={FadeOut.duration(200)} style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {!reduceMotion && (
        <Animated.View style={skierStyle}>
          <Skier nation="ITA" scale={2} paused={false} />
        </Animated.View>
      )}
      <Animated.View style={nameStyle}>
        <Text style={styles.name}>
          <Text style={styles.light}>{strings.appName.slice(0, 5)}</Text>
          <Text style={styles.bold}>{strings.appName.slice(5).toUpperCase()}</Text>
        </Text>
      </Animated.View>
      <View style={styles.snow} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: NIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    zIndex: 1000,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 30,
  },
  light: {
    fontWeight: 300,
    letterSpacing: 0.5,
  },
  bold: {
    fontWeight: 800,
    letterSpacing: 1.5,
    color: ICE,
  },
  snow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '22%',
    backgroundColor: '#E6EEF9',
    opacity: 0.08,
  },
});

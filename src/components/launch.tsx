import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Image } from 'expo-image';
import { strings } from '@/constants/strings';

const NIGHT = '#0E2240';
const ICE = '#8FD3F4';
/** Whole animation, under a second (SPEC 5b, F6). */
const TOTAL_MS = 900;

/** Pages that must show their text at once (privacy pages, opened by Facebook and others). */
const SKIP = ['/privacy', '/eliminazione-dati'];

const LOGO = require('../../assets/images/icon.png');

/**
 * Launch animation with the logo (SPEC 5b, F6; logo chosen on 16/11): the logo
 * rolls in like a snowball on night blue and the name appears, under a second;
 * then the screen fades away. Shown once each time the app starts.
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
      x.set(withTiming(0, { duration: 600, easing: Easing.out(Easing.cubic) }));
      name.set(withDelay(250, withTiming(1, { duration: 300 })));
    } else name.set(1);
    const id = setTimeout(() => setVisible(false), reduceMotion ? 400 : TOTAL_MS - 200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, at start
  }, []);

  // From -1 (out on the left) to 0 (centre): the logo rolls in, a full turn.
  const logoStyle = useAnimatedStyle(() => ({ opacity: 1 + Math.min(0, x.value), transform: [{ translateX: x.value * 140 }, { rotate: `${x.value * 360}deg` }] }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: name.value, transform: [{ translateY: (1 - name.value) * 8 }] }));

  if (!visible) return null;
  return (
    <Animated.View exiting={FadeOut.duration(200)} style={styles.fill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={reduceMotion ? undefined : logoStyle}>
        <Image source={LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
      </Animated.View>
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
  logo: {
    width: 112,
    height: 112,
    borderRadius: 26,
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

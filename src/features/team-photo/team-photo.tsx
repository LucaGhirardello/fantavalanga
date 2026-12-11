import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';

import { teamInitials } from './initials';

/**
 * The team's picture (SPEC 5b, A8): the photo in a circle, or without one a
 * coloured circle (sunset pink, like the presentation) with the team's initials.
 */
export function TeamPhoto({ url, name, size = 40, ring }: { url: string | null | undefined; name: string; size?: number; ring?: string }) {
  const frame = { width: size, height: size, borderRadius: size / 2, borderColor: ring ?? 'transparent', borderWidth: ring ? 2 : 0 };
  if (url) {
    return (
      <View style={[styles.frame, frame]}>
        <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel={name} />
      </View>
    );
  }
  return (
    <View style={[styles.frame, frame]} accessible accessibilityLabel={name}>
      {/* No touches on the drawing: on Android an Svg can keep the tap from the row around it. */}
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="team-photo-empty" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#C6729A" />
            <Stop offset="1" stopColor="#F4A487" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#team-photo-empty)" />
      </Svg>
      <ThemedText style={[styles.initials, { fontSize: size * 0.36, lineHeight: size * 0.44 }]}>{teamInitials(name)}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: 800,
  },
});

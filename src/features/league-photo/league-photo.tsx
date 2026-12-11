import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { teamInitials } from '@/features/team-photo/initials';

/**
 * The league's picture (Luca, 09/12/2026): a rounded square like an iPhone app icon, so it
 * never looks like a team (teams are pink circles). The photo when the league's admin has
 * set one, otherwise a blue gradient with the league's initials.
 */
export function LeaguePhoto({ url, name, size = 44 }: { url: string | null | undefined; name: string; size?: number }) {
  const frame = { width: size, height: size, borderRadius: size * 0.27 };
  if (url) {
    return (
      <View style={[styles.frame, frame]}>
        <Image source={{ uri: url }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel={name} />
      </View>
    );
  }
  return (
    <View style={[styles.frame, frame]} accessible accessibilityLabel={name}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="league-photo-empty" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#64D2FF" />
            <Stop offset="1" stopColor="#0A63E0" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#league-photo-empty)" />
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
    // The smooth corners of iPhone icons (iOS only; elsewhere ordinary rounded corners).
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  initials: {
    color: '#FFFFFF',
    fontWeight: 800,
  },
});

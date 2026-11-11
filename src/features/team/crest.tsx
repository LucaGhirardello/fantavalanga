import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { strings } from '@/constants/strings';

// Team crests (SPEC 5b, A8): placeholders until Luca picks the funny set
// (broken skis, beer, bombardino…). The editor comes later.

export const CRESTS = {
  valanga: { emoji: '🏔️', color: '#0E2240' },
  'sci-rotti': { emoji: '🎿', color: '#D62839' },
  birra: { emoji: '🍺', color: '#C88A12' },
  bombardino: { emoji: '🥃', color: '#7A4A1E' },
  fiocco: { emoji: '❄️', color: '#2C6FB0' },
  vetta: { emoji: '🚩', color: '#1E7A4C' },
} as const;

export type CrestCode = keyof typeof CRESTS;

const isCrest = (code: string | null | undefined): code is CrestCode => !!code && code in CRESTS;

/** A shield with the crest's picture; the default one when the team has none yet. */
export function Crest({ crest, size = 40 }: { crest: string | null | undefined; teamId?: number; size?: number }) {
  const code: CrestCode = isCrest(crest) ? crest : 'valanga';
  const { emoji, color } = CRESTS[code];
  return (
    <View style={{ width: size, height: size * 1.15 }} accessibilityRole="image" accessibilityLabel={strings.crest.label(strings.crest.names[code])}>
      <Svg width={size} height={size * 1.15} viewBox="0 0 40 46">
        <Path d="M20 1 L38 7 L38 22 C38 34 30 41 20 45 C10 41 2 34 2 22 L2 7 Z" fill={color} stroke="#FFFFFF" strokeWidth={2.5} />
        <Path d="M20 4 L35 9 L35 22 C35 32 28 38 20 41.5" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={2} />
      </Svg>
      <View style={styles.middle}>
        <Text style={{ fontSize: size * 0.45 }} importantForAccessibility="no">
          {emoji}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 4,
  },
});

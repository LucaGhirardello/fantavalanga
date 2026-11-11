// Pixel-art pieces of the team screen (SPEC 5b): the six slots with the skiers (A1)
// and the budget bar without numbers (A4).

import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { pixelated, pixelStyles, PixelFlag, Skier } from '@/components/pixel';
import { ThemedText } from '@/components/themed-text';
import { SLOT_BACKGROUND } from '@/constants/pixel.generated';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { BUDGET, PER_GENDER, summarizeLineup } from '@/features/team/rules';
import { useTheme } from '@/hooks/use-theme';

const t = strings.team.pixel;

const initials = (a: ListedAthlete) => `${a.first_name[0] ?? ''}${a.last_name[0] ?? ''}`.toUpperCase();

/** Whole-number zoom for the pixel art: 1 on phones, 2 on wide screens. */
export function usePixelScale() {
  const { width } = useWindowDimensions();
  return width >= 640 ? 2 : 1;
}

/** Outline colour of the pixel art: night blue, ice blue in dark mode. */
function useInk() {
  return useTheme().accent;
}

interface SlotsProps {
  lineup: ListedAthlete[];
  captainId: number | null;
  editable: boolean;
  onRemove: (id: number) => void;
  /** While "Make me a team" spins the slots (A5). */
  spinning?: boolean[];
}

/** Three slots for the women and three for the men, filled in the order the athletes were picked. */
export function PixelSlots({ lineup, captainId, editable, onRemove, spinning }: SlotsProps) {
  const ink = useInk();
  const group = (gender: 'F' | 'M', offset: number) => {
    const picked = lineup.filter((a) => a.gender === gender);
    return (
      <View style={styles.group}>
        <ThemedText style={[pixelStyles.font, styles.groupLabel, { color: ink }]}>{gender === 'F' ? t.women : t.men}</ThemedText>
        <View style={styles.row}>
          {Array.from({ length: PER_GENDER }, (_, i) => (
            <Slot
              key={i}
              athlete={picked[i] ?? null}
              captain={!!picked[i] && picked[i].id === captainId}
              editable={editable}
              onRemove={onRemove}
              spinning={spinning?.[offset + i] ?? false}
            />
          ))}
        </View>
      </View>
    );
  };
  return (
    <View style={styles.slots} accessibilityLabel={t.slotsLabel(lineup.length)}>
      {group('F', 0)}
      {group('M', 3)}
    </View>
  );
}

const SLOT_W = 44;
const SLOT_H = 56;
// The skier runs away to the right in about 0.45 s, in 5 jerky steps.
const RUN_MS = 450;

function Slot({ athlete, captain, editable, onRemove, spinning }: { athlete: ListedAthlete | null; captain: boolean; editable: boolean; onRemove: (id: number) => void; spinning: boolean }) {
  const scale = usePixelScale();
  const ink = useInk();
  const reduceMotion = useReducedMotion();
  // While the skier of a just-filled slot runs away, keep showing it.
  const [leaving, setLeaving] = useState(false);
  const previous = useRef<ListedAthlete | null>(athlete);
  const run = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    const was = previous.current;
    previous.current = athlete;
    if (!was && athlete && !reduceMotion) {
      setLeaving(true);
      run.set(0);
      run.set(withTiming(1, { duration: RUN_MS, easing: (x) => Math.floor(x * 5) / 5 }));
      const id = setTimeout(() => {
        setLeaving(false);
        pop.set(withSequence(withTiming(0.7, { duration: 0 }), withTiming(1.12, { duration: 180, easing: Easing.out(Easing.quad) }), withTiming(1, { duration: 120 })));
      }, RUN_MS);
      return () => clearTimeout(id);
    }
  }, [athlete, reduceMotion, run, pop]);

  const runStyle = useAnimatedStyle(() => ({
    opacity: 1 - run.value,
    transform: [{ translateX: run.value * 34 * scale }, { translateY: -run.value * 4 * scale }],
  }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const w = SLOT_W * scale;
  const h = SLOT_H * scale;
  const full = athlete && !leaving && !spinning;
  const frame = [styles.slot, { width: w + 4, height: h + 4, borderColor: ink, shadowColor: ink }];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={athlete ? `${athlete.first_name} ${athlete.last_name}${captain ? `, ${strings.team.captain}` : ''}. ${editable ? t.tapToRemove : ''}` : t.empty}
      disabled={!athlete || !editable}
      onPress={() => athlete && onRemove(athlete.id)}
      style={frame}>
      {full ? (
        <Animated.View style={[styles.fullSlot, popStyle]}>
          <PixelFlag nation={athlete.nation} scale={2 * scale} />
          <ThemedText style={[pixelStyles.font, styles.initials, { color: '#0E2240', fontSize: 8 * scale, lineHeight: 10 * scale }]} numberOfLines={1}>
            {initials(athlete)}
          </ThemedText>
          {captain && (
            <View style={[styles.captain, { borderColor: '#0E2240' }]}>
              <ThemedText style={[pixelStyles.font, styles.captainText]}>C</ThemedText>
            </View>
          )}
        </Animated.View>
      ) : (
        <View style={StyleSheet.absoluteFill}>
          <Image source={SLOT_BACKGROUND} contentFit="fill" style={[StyleSheet.absoluteFill, pixelated]} />
          {spinning ? (
            <SpinReel scale={scale} />
          ) : (
            <Animated.View style={[styles.skier, leaving && runStyle]}>
              <Skier scale={scale} />
            </Animated.View>
          )}
        </View>
      )}
    </Pressable>
  );
}

// Flags that roll by like a slot machine reel (A5).
const REEL = ['ITA', 'SUI', 'AUT', 'NOR', 'FRA', 'USA', 'GER', 'SWE', 'SLO', 'CAN'];

function SpinReel({ scale }: { scale: number }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * REEL.length));
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % REEL.length), 70);
    return () => clearInterval(id);
  }, []);
  return (
    <View style={styles.reel}>
      <PixelFlag nation={REEL[i]} scale={2 * scale} />
    </View>
  );
}

/** Budget as a progress bar only (A4): ice stripes, red and shaking when over the budget. */
export function PixelBudget({ lineup }: { lineup: ListedAthlete[] }) {
  const ink = useInk();
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { spent, remaining } = summarizeLineup(lineup);
  const over = remaining < 0;
  const ratio = Math.min(1, spent / BUDGET);

  const width = useSharedValue(ratio);
  const shake = useSharedValue(0);
  useEffect(() => {
    // Six visible steps, like the prototype.
    width.set(reduceMotion ? ratio : withTiming(ratio, { duration: 400, easing: (x) => Math.ceil(x * 6) / 6 }));
  }, [ratio, width, reduceMotion]);
  useEffect(() => {
    if (!over || reduceMotion) return;
    shake.set(withSequence(...[-4, 4, -3, 2, 0].map((x) => withTiming(x, { duration: 60 }))));
  }, [over, spent, shake, reduceMotion]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return (
    <Animated.View
      style={[styles.budget, shakeStyle]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t.budgetLabel(spent, remaining)}
      accessibilityValue={{ min: 0, max: BUDGET, now: Math.min(spent, BUDGET) }}>
      <ThemedText style={[pixelStyles.font, styles.groupLabel, { color: ink }]}>{t.budget}</ThemedText>
      <View style={[styles.track, { borderColor: ink, shadowColor: ink, backgroundColor: '#FFFFFF' }]}>
        <Animated.View style={[styles.fill, { backgroundColor: over ? theme.danger : '#8FD3F4' }, fillStyle]}>
          {!over && <View style={styles.stripes}>{Array.from({ length: 80 }, (_, i) => <View key={i} style={styles.stripe} />)}</View>}
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    flexWrap: 'wrap',
  },
  group: {
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  groupLabel: {
    fontSize: 8,
    lineHeight: 12,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.one + 2,
  },
  slot: {
    borderWidth: 2,
    overflow: 'hidden',
    backgroundColor: '#F2F6FB',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  skier: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  fullSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  initials: {
    textAlign: 'center',
  },
  captain: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderWidth: 1.5,
    backgroundColor: '#F2C14E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captainText: {
    fontSize: 6,
    lineHeight: 8,
    color: '#0E2240',
  },
  reel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budget: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  track: {
    flex: 1,
    height: 14,
    borderWidth: 2,
    overflow: 'hidden',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  stripes: {
    flexDirection: 'row',
    height: '100%',
    gap: 6,
    paddingLeft: 6,
  },
  stripe: {
    width: 2,
    height: '100%',
    backgroundColor: '#5BB7E6',
  },
});

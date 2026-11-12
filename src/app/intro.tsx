import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Skier } from '@/components/pixel';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, MinTouch, Radius, Spacing } from '@/constants/theme';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';

const t = strings.intro;
const INK = '#0E2240';

/**
 * Welcome in 4 animated pages with the pixel skier (SPEC 5b, E1). "Salta" is
 * always visible; at the end the user goes straight to picking the team.
 */
export default function IntroScreen() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const { markIntroSeen } = useTour();
  const [page, setPage] = useState(0);
  const last = page === t.pages.length - 1;

  function finish() {
    markIntroSeen();
    if (router.canGoBack()) router.back();
    router.navigate('/');
  }

  const entering = reduceMotion ? FadeIn.duration(150) : FadeInRight.springify().damping(20);

  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <View style={styles.top}>
          <ThemedText type="smallBold">{strings.appName}</ThemedText>
          <ThemedText type="smallBold" themeColor="accent" accessibilityRole="button" onPress={finish} style={styles.skip}>
            {t.skip}
          </ThemedText>
        </View>

        <Animated.View key={page} entering={entering} style={styles.content}>
          <View style={styles.scene}>{[<SixSkiers key={0} />, <Credits key={1} />, <Captain key={2} />, <Bonuses key={3} />][page]}</View>
          <ThemedText type="title" style={styles.center} accessibilityRole="header">
            {t.pages[page].title}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {t.pages[page].text}
          </ThemedText>
        </Animated.View>

        <View style={styles.bottom}>
          <View style={styles.dots} accessibilityLabel={t.pageOf(page + 1, t.pages.length)}>
            {t.pages.map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i === page ? theme.accent : theme.backgroundSelected }, i === page && styles.dotActive]} />
            ))}
          </View>
          <Button label={last ? t.pickTeam : t.next} onPress={() => (last ? finish() : setPage(page + 1))} />
          {page > 0 && (
            <ThemedText type="smallBold" themeColor="textSecondary" accessibilityRole="button" onPress={() => setPage(page - 1)} style={styles.back}>
              {t.back}
            </ThemedText>
          )}
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/** Page 1: three women and three men drop into their slots one by one. */
function SixSkiers() {
  return (
    <View style={styles.sixWrap}>
      {(['F', 'M'] as const).map((g, row) => (
        <View key={g} style={styles.sixGroup}>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.label}>
            {(g === 'F' ? strings.team.pixel.women : strings.team.pixel.men).toUpperCase()}
          </ThemedText>
          <View style={styles.sixRow}>
            {[0, 1, 2].map((i) => (
              <Drop key={i} delay={(row * 3 + i) * 220}>
                <View style={styles.slot}>
                  <Skier nation={['ITA', 'SUI', 'NOR', 'AUT', 'FRA', 'USA'][row * 3 + i]} />
                </View>
              </Drop>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

function Drop({ delay, style: extra, children }: { delay: number; style?: object; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const y = useSharedValue(reduceMotion ? 0 : 1);
  useEffect(() => {
    if (!reduceMotion) y.set(withDelay(delay, withTiming(0, { duration: 260, easing: (x) => Math.ceil(x * 4) / 4 })));
  }, [y, delay, reduceMotion]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - y.value, transform: [{ translateY: -y.value * 30 }] }));
  return <Animated.View style={[extra, style]}>{children}</Animated.View>;
}

/** Page 2: the budget bar fills up while 100 counts up. */
function Credits() {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const [n, setN] = useState(reduceMotion ? 100 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => setN((x) => (x >= 100 ? 100 : x + 5)), 50);
    return () => clearInterval(id);
  }, [reduceMotion]);
  return (
    <View style={styles.creditsWrap}>
      <Skier nation="ITA" scale={2} />
      <ThemedText themeColor="accent" style={styles.bigNumber}>
        {n}
      </ThemedText>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View style={[styles.fill2, { width: `${n}%`, backgroundColor: theme.ice }]} />
      </View>
    </View>
  );
}

/** Page 3: the captain with the gold helmet and a pulsing ×2. */
function Captain() {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduceMotion) pulse.set(withRepeat(withSequence(withTiming(1.25, { duration: 300 }), withTiming(1, { duration: 300 })), -1));
  }, [pulse, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <View style={styles.captainWrap}>
      <Skier nation="SUI" captain scale={3} />
      <Animated.View style={[styles.times2, style]}>
        <Text style={styles.times2Text}>×2</Text>
      </Animated.View>
    </View>
  );
}

/** Page 4: crazy bonuses pop around the skier. */
function Bonuses() {
  return (
    <View style={styles.captainWrap}>
      <Skier nation="NOR" scale={3} />
      {t.bonusTags.map((tag, i) => (
        <Drop key={tag} delay={300 + i * 350} style={[styles.tag1, styles.tag2, styles.tag3][i]}>
          <View style={styles.tag}>
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        </Drop>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    minHeight: MinTouch + Spacing.two,
  },
  skip: {
    padding: Spacing.two,
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    justifyContent: 'center',
  },
  scene: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  bottom: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
    alignItems: 'stretch',
  },
  back: {
    textAlign: 'center',
    padding: Spacing.two,
  },
  dots: {
    flexDirection: 'row',
    gap: Spacing.one,
    alignSelf: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 22,
  },
  sixWrap: {
    gap: Spacing.three,
    alignItems: 'center',
  },
  sixGroup: {
    alignItems: 'center',
    gap: 4,
  },
  sixRow: {
    flexDirection: 'row',
    gap: 6,
  },
  label: {
    fontWeight: 600,
    letterSpacing: 0.6,
  },
  // The pixel skiers live in rounded frames like the app's cards (Luca, 12/11).
  slot: {
    borderWidth: 2,
    borderColor: '#8FD3F4',
    borderRadius: Radius.small,
    overflow: 'hidden',
    backgroundColor: '#DCEBF7',
  },
  creditsWrap: {
    alignItems: 'center',
    gap: Spacing.two,
    width: 240,
  },
  bigNumber: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: 800,
  },
  track: {
    width: '100%',
    height: 10,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  fill2: {
    height: '100%',
    borderRadius: Radius.pill,
  },
  captainWrap: {
    width: 260,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  times2: {
    position: 'absolute',
    right: 30,
    top: 20,
    backgroundColor: '#F2C14E',
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  times2Text: {
    fontSize: 20,
    fontWeight: 800,
    color: INK,
  },
  tag: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(14, 34, 64, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  tag1: {
    position: 'absolute',
    left: 0,
    top: 10,
  },
  tag2: {
    position: 'absolute',
    right: 0,
    top: 60,
  },
  tag3: {
    position: 'absolute',
    left: 10,
    bottom: 20,
  },
  tagText: {
    fontSize: 13,
    fontWeight: 600,
    color: INK,
  },
});

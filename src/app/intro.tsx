import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInRight,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { CURRENCY, strings } from '@/constants/strings';
import { MaxContentWidth, MinTouch, Radius, Spacing } from '@/constants/theme';
import { Illustration } from '@/grafica/illustration';
import { INTRO_SCENE, INTRO_SIX, introCaptain, introCredits, introFall, introSixBackground, introSixSkier } from '@/grafica/scenes';
import { useTour } from '@/features/tour/tour-context';
import { useTheme } from '@/hooks/use-theme';

const t = strings.intro;

/**
 * Welcome in 4 animated pages with the illustrated skier (SPEC 5b, E1 of 16/11). "Salta" is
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

/** Scene box of the welcome pages (260 × 160), as wide as the page allows. */
function useSceneSize() {
  const { width } = useWindowDimensions();
  const w = Math.min(360, width - Spacing.four * 2);
  return { width: w, height: Math.round((w * INTRO_SCENE.height) / INTRO_SCENE.width) };
}

/** A phase 0–1 that loops every `ms` (about 30 frames a second); fixed with "Reduce motion". */
function useLoop(ms: number, still: number) {
  const reduceMotion = useReducedMotion();
  const [phase, setPhase] = useState(reduceMotion ? still : 0);
  useEffect(() => {
    if (reduceMotion) return;
    const start = Date.now();
    let raf = 0;
    let last = 0;
    const step = () => {
      const now = Date.now();
      if (now - last > 33) {
        last = now;
        setPhase(((now - start) % ms) / ms);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ms, reduceMotion]);
  return phase;
}

const SIX_BG = introSixBackground();
const SIX = INTRO_SIX.map((_, i) => introSixSkier(i));

/** Page 1: three pink women and three blue men, all alike, breathing a little. */
function SixSkiers() {
  const size = useSceneSize();
  return (
    <View style={[styles.sceneBox, size]}>
      <Illustration xml={SIX_BG} style={StyleSheet.absoluteFill} />
      {SIX.map((xml, i) => (
        <Breathing key={i} index={i} origin={`${(INTRO_SIX[i].x / INTRO_SCENE.width) * 100}% ${(INTRO_SIX[i].y / INTRO_SCENE.height) * 100}%`}>
          <Illustration xml={xml} style={StyleSheet.absoluteFill} />
        </Breathing>
      ))}
    </View>
  );
}

function Breathing({ index, origin, children }: { index: number; origin: string; children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    t.set(withDelay(index * 270 + (index > 2 ? 400 : 0), withRepeat(withTiming(1, { duration: 2200 + (index % 3) * 300, easing: Easing.linear }), -1)));
  }, [t, index, reduceMotion]);
  const style = useAnimatedStyle(() => {
    const b = t.value * Math.PI * 2;
    return { transform: [{ rotate: `${Math.sin(b) * 1.6}deg` }, { translateY: -Math.abs(Math.sin(b * 2)) * 0.6 }] };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: origin }, style]}>{children}</Animated.View>;
}

/** Page 2: the snowcat grooms the bar from 0 to 100 credits, the number counting up. */
function Credits() {
  const size = useSceneSize();
  const phase = useLoop(6600, 1);
  const v = phase < 0.7 ? (phase / 0.7) * 100 : 100;
  const xml = useMemo(() => introCredits(v, CURRENCY.many), [v]);
  return <Illustration xml={xml} style={[styles.sceneBox, size]} />;
}

const CAPTAIN = introCaptain();

/** Page 3: the captain with the "C" on the chest. */
function Captain() {
  const size = useSceneSize();
  return <Illustration xml={CAPTAIN} style={[styles.sceneBox, size]} />;
}

/** Page 4: down the slope, the skis cross, a fall that rolls into a snowball (one smooth loop). */
function Bonuses() {
  const size = useSceneSize();
  const phase = useLoop(5200, 0.92);
  const xml = useMemo(() => introFall(phase), [phase]);
  return <Illustration xml={xml} style={[styles.sceneBox, size]} />;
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
  sceneBox: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
});

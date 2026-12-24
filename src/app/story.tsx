import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { SkierPicture } from '@/grafica/skier-picture';
import { PressableScale } from '@/components/pressable-scale';
import { Snowball } from '@/components/snowball';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { useAthletes } from '@/features/athletes/use-athletes';
import type { Slide } from '@/features/story/build-story';
import { loadStory } from '@/features/story/load-story';
import { SITE_URL } from '@/features/team/share-image';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';

const t = strings.story;
/** Each story stays about 5 seconds, then the next one starts (tap to go on sooner). */
const SLIDE_MS = 5000;
const NIGHT = '#0E2240';
const ICE = '#8FD3F4';
const GOLD = '#F2C14E';

/** "La tua giornata" as full-screen stories (SPEC 5b, B4). */
export default function StoryScreen() {
  const params = useLocalSearchParams<{ round?: string }>();
  const { state } = useTeam();
  const teamId = state?.team?.id ?? null;
  const roundNumber = params.round ? Number(params.round) : null;
  const load = useCallback(() => (teamId === null ? Promise.resolve(null) : loadStory(teamId, roundNumber)), [teamId, roundNumber]);
  const { data, error, loading } = useAsync(load);
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={[styles.fill, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {data ? (
        <Stories slides={data.slides} juryLabels={data.juryLabels} team={state?.team?.name ?? ''} onClose={close} />
      ) : (
        <View style={styles.center}>
          {loading && !error ? (
            <Snowball />
          ) : (
            <>
              <Text style={styles.body}>{error ? strings.points.loadError : strings.points.none}</Text>
              <Button label={t.close} onPress={close} />
            </>
          )}
        </View>
      )}
    </View>
  );
}

function Stories({ slides, juryLabels, team, onClose }: { slides: Slide[]; juryLabels: Record<string, string>; team: string; onClose: () => void }) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const last = index === slides.length - 1;
  const started = useRef(0);

  // The bar of the current story fills up; at the end the next one starts. The
  // last story (share) waits; "Reduce motion" turns the timer off.
  useEffect(() => {
    started.current = Date.now() - elapsed;
    if (paused || last || reduceMotion) return;
    const id = setInterval(() => {
      const e = Date.now() - started.current;
      if (e >= SLIDE_MS) {
        setIndex((i) => Math.min(slides.length - 1, i + 1));
        setElapsed(0);
        started.current = Date.now();
      } else setElapsed(e);
    }, 50);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the story or pause changes
  }, [index, paused, last, reduceMotion, slides.length]);

  const go = (step: number) => {
    setElapsed(0);
    setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + step)));
  };

  const slide = slides[index];
  return (
    <View style={styles.fill}>
      <View style={styles.bars} accessibilityLabel={t.slideOf(index + 1, slides.length)}>
        {slides.map((s, i) => (
          <View key={i} style={styles.bar}>
            <View style={[styles.barFill, { width: `${i < index ? 100 : i > index ? 0 : last || reduceMotion ? 100 : (elapsed / SLIDE_MS) * 100}%` }]} />
          </View>
        ))}
      </View>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.close} onPress={onClose} hitSlop={8} style={styles.close}>
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Tap left for back, right for next; hold to pause, as in the stories everybody knows. */}
      <View style={styles.fill}>
        <Animated.View key={index} entering={reduceMotion ? undefined : FadeIn.duration(220)} style={styles.slide}>
          <SlideView slide={slide} juryLabels={juryLabels} team={team} />
        </Animated.View>
        {!last && (
          <View style={styles.taps} pointerEvents="box-none">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.back}
              style={styles.tapLeft}
              onPress={() => go(-1)}
              onLongPress={() => setPaused(true)}
              onPressOut={() => setPaused(false)}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.next}
              style={styles.tapRight}
              onPress={() => go(1)}
              onLongPress={() => setPaused(true)}
              onPressOut={() => setPaused(false)}
            />
          </View>
        )}
        {last && slides.length > 1 && (
          <Pressable accessibilityRole="button" accessibilityLabel={t.back} style={styles.backLast} onPress={() => go(-1)}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function SlideView({ slide, juryLabels, team }: { slide: Slide; juryLabels: Record<string, string>; team: string }) {
  const { athletes } = useAthletes();
  const nation = useMemo(() => new Map(athletes.map((a) => [a.id, a.nation])), [athletes]);
  const gender = useMemo(() => new Map(athletes.map((a) => [a.id, a.gender as 'M' | 'F'])), [athletes]);
  const [message, setMessage] = useState<string | null>(null);

  switch (slide.kind) {
    case 'total':
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.totalKicker(slide.round)}</Text>
          <Animated.Text entering={ZoomIn.springify().damping(14)} style={styles.huge}>
            {slide.points}
          </Animated.Text>
          <Text style={styles.title}>{t.pointsWord(slide.points)}</Text>
          {slide.rank !== null && slide.teams !== null && <Text style={styles.body}>{t.rank(slide.rank, slide.teams)}</Text>}
        </View>
      );
    case 'hero':
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.heroKicker}</Text>
          <SkierPicture gender={gender.get(slide.athleteId) ?? 'M'} nation={nation.get(slide.athleteId)} captain={slide.captain} size={170} />
          <Text style={styles.title}>{slide.name}</Text>
          <Text style={[styles.big, { color: GOLD }]}>{t.points(slide.points)}</Text>
          {slide.captain && <Text style={styles.body}>{t.heroCaptain}</Text>}
        </View>
      );
    case 'flop':
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.flopKicker}</Text>
          <View style={styles.flopSkier}>
            <SkierPicture gender={gender.get(slide.athleteId) ?? 'M'} nation={nation.get(slide.athleteId)} pose="flail" size={170} />
          </View>
          <Text style={styles.title}>{slide.name}</Text>
          <Text style={styles.big}>{t.points(slide.points)}</Text>
          <Text style={styles.body}>{t.flopLines[slide.line] ?? t.flopLines[0]}</Text>
        </View>
      );
    case 'jury':
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.juryKicker}</Text>
          <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.badge}>
            <Text style={styles.badgeText}>
              {juryLabels[slide.code] ?? strings.scoreCodes[slide.code] ?? slide.code} {t.points(slide.points)}
            </Text>
          </Animated.View>
          <Text style={styles.title}>{slide.name}</Text>
        </View>
      );
    case 'leagues':
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.leaguesKicker}</Text>
          {slide.leagues.map((l, i) => (
            // Two leagues can show the same neutral name (blocked players), so not by name alone.
            <View key={`${i}-${l.name}`} style={styles.leagueRow}>
              <Text style={styles.leagueName} numberOfLines={1}>
                {l.name}
              </Text>
              <Text style={styles.leagueRank}>{t.leagueRank(l.rank!, l.members)}</Text>
            </View>
          ))}
        </View>
      );
    case 'share': {
      const text = t.shareText(team, slide.round, slide.points, slide.hero, `https://${SITE_URL}`);
      const share = async () => {
        setMessage(null);
        try {
          if (Platform.OS === 'web' && navigator.share) await navigator.share({ text });
          else if (Platform.OS === 'web' && navigator.clipboard) {
            await navigator.clipboard.writeText(text);
            setMessage(t.copied);
          } else await Share.share({ message: text });
        } catch {
          // Closing the share menu is not an error.
        }
      };
      return (
        <View style={styles.block}>
          <Text style={styles.kicker}>{t.shareKicker}</Text>
          <Text style={styles.title}>{team}</Text>
          <Text style={styles.huge}>{slide.points}</Text>
          <Text style={styles.body}>{text.replace(/ Sfidami: .*$/, '')}</Text>
          <PressableScale accessibilityRole="button" onPress={() => void share()} style={styles.shareButton}>
            <Ionicons name="share-outline" size={20} color={NIGHT} />
            <Text style={styles.shareText}>{t.share}</Text>
          </PressableScale>
          {message && <Text style={styles.small}>{message}</Text>}
        </View>
      );
    }
  }
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: NIGHT,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  bars: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.two,
  },
  close: {
    width: MinTouch,
    height: MinTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
  },
  taps: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  tapLeft: {
    flex: 1,
  },
  tapRight: {
    flex: 2,
  },
  backLast: {
    position: 'absolute',
    left: Spacing.two,
    bottom: Spacing.four,
    width: MinTouch,
    height: MinTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: {
    alignItems: 'center',
    gap: Spacing.three,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  kicker: {
    color: ICE,
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: 1.2,
  },
  huge: {
    color: '#FFFFFF',
    fontSize: 96,
    lineHeight: 104,
    fontWeight: 800,
  },
  big: {
    color: '#FFFFFF',
    fontSize: 44,
    lineHeight: 50,
    fontWeight: 800,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: 700,
    textAlign: 'center',
  },
  body: {
    color: '#DCE6F2',
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  small: {
    color: '#A9BCD3',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  flopSkier: {
    transform: [{ rotate: '-20deg' }],
    marginVertical: Spacing.three,
  },
  badge: {
    backgroundColor: GOLD,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  badgeText: {
    color: NIGHT,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 800,
    textAlign: 'center',
  },
  leagueRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  leagueName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: 600,
  },
  leagueRank: {
    color: ICE,
    fontSize: 17,
    fontWeight: 800,
  },
  // Ice blue on the night background: the app's button colours would vanish here.
  shareButton: {
    width: '100%',
    minHeight: 52,
    marginTop: Spacing.three,
    borderRadius: Radius.control,
    backgroundColor: ICE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  shareText: {
    color: NIGHT,
    fontSize: 17,
    fontWeight: 700,
  },
});

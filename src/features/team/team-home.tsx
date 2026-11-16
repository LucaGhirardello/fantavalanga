// The Team screen of a saved team (SPEC 5b, H1 "Il numero gigante sopra la montagna",
// 16/11): the weekend's scene behind (H2) with falling snow, today's points huge and
// thin, then glass panels: "Oggi si gara", the lock, the team as a list with flags.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { WIDE_FLAGS } from '@/constants/flags.generated';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { LockRing } from '@/features/team/lock-ring';
import type { TeamState } from '@/features/team/team-context';
import { raceMoment } from '@/features/today/estimate';
import { liveSummary } from '@/features/today/live';
import { TodayCard, type useToday } from '@/features/today/today-card';
import { Glass } from '@/grafica/glass';
import { useScene } from '@/grafica/scene-context';
import { useAsync } from '@/hooks/use-async';
import { formatWeekday } from '@/lib/format';
import { supabase } from '@/lib/supabase';

const t = strings.home;

interface Props {
  state: TeamState;
  /** The saved lineup, in lineup order. */
  lineup: ListedAthlete[];
  photoUrl: string | null;
  today: ReturnType<typeof useToday>;
  hasPlayed: boolean;
  lastPlayed: number | null;
  onEdit: () => void;
}

const romeToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/** Points of the last round played and the best league position, for the line under the number. */
async function loadHome(teamId: number) {
  const [rounds, leagues, next] = await Promise.all([
    supabase.from('team_rounds').select('points, rounds(number)').eq('team_id', teamId),
    supabase.rpc('my_leagues'),
    supabase.from('races').select('race_date, gender').gte('race_date', romeToday()).neq('status', 'cancelled').order('race_date').limit(12),
  ]);
  const played = ((rounds.data ?? []) as { points: number; rounds: { number: number } | null }[])
    .filter((r) => r.rounds)
    .sort((a, b) => b.rounds!.number - a.rounds!.number);
  const ranked = ((leagues.data ?? []) as unknown as { name: string; my_rank?: number | null }[]).filter((l) => l.my_rank);
  const best = ranked.sort((a, b) => a.my_rank! - b.my_rank!)[0] ?? null;
  return { played, best, next: (next.data ?? []) as { race_date: string; gender: string }[] };
}

export function TeamHome({ state, lineup, photoUrl, today, hasPlayed, lastPlayed, onEdit }: Props) {
  const scene = useScene();
  const team = state.team!;
  const load = useCallback(() => loadHome(team.id), [team.id]);
  const { data } = useAsync(load, { refreshOnFocus: true });
  const captainId = state.captain_id ?? null;

  // Today's races of the team (from its first round on) and its results.
  const ids = lineup.map((a) => a.id);
  const summary = liveSummary(today.data?.results ?? [], ids, captainId);
  const raceDay = today.races.length > 0;
  const hasToday = (today.data?.results ?? []).some((r) => ids.includes(r.athlete_id));
  // The number: today's points on race days, otherwise those of the last round played.
  const last = data?.played.find((r) => lastPlayed !== null && r.rounds!.number <= lastPlayed);
  const number = raceDay ? summary.points : (last?.points ?? 0);
  const caption = raceDay ? t.today : last ? t.round(last.rounds!.number) : t.season;
  const sub = [data?.best ? t.leagueRank(data.best.my_rank!, data.best.name) : null, state.round ? t.roundLabel(state.round.number) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.fill}>
      <SceneBackground image={scene.info.image} raceDay={raceDay} leader={data?.best?.my_rank === 1} />
      <Screen transparent>
        <View style={styles.top}>
          <Pressable accessibilityRole="button" accessibilityLabel={strings.teamPhoto.title} onPress={() => router.push('/team-photo')}>
            <TeamPhoto url={photoUrl} name={team.name} size={56} ring="rgba(255,255,255,0.85)" />
          </Pressable>
          <Text style={styles.name} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
            {team.name}
          </Text>
          <Text style={styles.number} accessibilityLabel={`${number} ${caption}`}>
            {raceDay && number > 0 ? <Text style={styles.plus}>+</Text> : null}
            {number}
          </Text>
          <Text style={styles.caption}>{caption}</Text>
          {sub !== '' && <Text style={styles.sub}>{sub}</Text>}
        </View>

        <Glass tint={scene.info.glass}>
          {raceDay && <TodayCard lineup={lineup} captainId={captainId} today={today} />}
          {state.round && <LockRing round={state.round} editable={state.editable === true} unlockAt={state.unlock_at ?? null} />}
          <TeamList lineup={lineup} captainId={captainId} today={today} next={data?.next ?? []} showToday={hasToday || raceDay} />
          <View style={styles.actions}>
            <Button label={t.edit} onPress={onEdit} />
            {hasPlayed && (
              <Card onPress={() => router.push(lastPlayed ? { pathname: '/story', params: { round: String(lastPlayed) } } : '/story')} style={styles.row}>
                <Ionicons name="play-circle" size={28} color="#FFFFFF" />
                <View style={styles.flex}>
                  <ThemedText type="smallBold">{strings.story.ready(lastPlayed ?? team.first_round_number ?? 1)}</ThemedText>
                  <ThemedText type="footnote" themeColor="textSecondary">
                    {strings.story.readyText}
                  </ThemedText>
                </View>
              </Card>
            )}
            {hasPlayed && (
              <ThemedText type="linkPrimary" accessibilityRole="link" onPress={() => router.push('/points')} style={styles.center}>
                {strings.competition.points}
              </ThemedText>
            )}
          </View>
        </Glass>
      </Screen>
    </View>
  );
}

/** Light over the scene: pink when first in a league, dawn on race mornings, darker at night (H1). */
export function skyTint(hour: number, raceDay: boolean, leader: boolean): string {
  if (hour >= 18 || hour < 6) return 'rgba(8, 16, 40, 0.38)';
  if (leader) return 'rgba(214, 96, 150, 0.22)';
  if (raceDay && hour < 9) return 'rgba(255, 160, 90, 0.2)';
  return 'rgba(8, 20, 48, 0.12)';
}

/** The scene of the weekend, covering the screen, with snow falling and a light shade for the text. */
function SceneBackground({ image, raceDay, leader }: { image: number; raceDay: boolean; leader: boolean }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" transition={300} accessibilityIgnoresInvertColors />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: skyTint(hour, raceDay, leader) }]} />
      {!reduceMotion && Array.from({ length: 16 }, (_, i) => <Flake key={i} i={i} width={width} height={height} />)}
    </View>
  );
}

function Flake({ i, width, height }: { i: number; width: number; height: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay((i * 1300) % 9000, withRepeat(withTiming(1, { duration: 7000 + (i % 5) * 1600, easing: Easing.linear }), -1)));
  }, [y, i]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -10 + y.value * (height + 20) }, { translateX: y.value * 24 }] }));
  const size = 3 + (i % 2);
  return <Animated.View style={[styles.flake, { left: (i * 47) % width, width: size, height: size, borderRadius: size, opacity: 0.45 + (i % 3) * 0.2 }, style]} />;
}

interface TeamListProps {
  lineup: ListedAthlete[];
  captainId: number | null;
  today: ReturnType<typeof useToday>;
  next: { race_date: string; gender: string }[];
  showToday: boolean;
}

/** The team as a list (like the 10 days of Weather): flag, name, captain, a bar of today's points. */
function TeamList({ lineup, captainId, today, next, showToday }: TeamListProps) {
  const results = today.data?.results ?? [];
  const bibs = today.data?.bibs ?? [];
  const ordered = [...lineup.filter((a) => a.gender === 'F'), ...lineup.filter((a) => a.gender === 'M')];
  const rows = (() => {
    return ordered.map((a) => {
      const factor = a.id === captainId ? 2 : 1;
      const mine = results.filter((r) => r.athlete_id === a.id);
      const points = mine.some((r) => r.total !== null) ? mine.reduce((s, r) => s + (r.total ?? 0), 0) * factor : null;
      const race = today.races.find((r) => r.gender === a.gender);
      const bib = race ? bibs.find((b) => b.race_id === race.id && b.athlete_id === a.id)?.bib : undefined;
      let status: string;
      if (points !== null) status = points > 0 ? `+${points}` : String(points);
      else if (race && showToday) {
        const m = raceMoment(race, today.now);
        status = bib === undefined ? t.notRacing : m === 'before' ? t.bib(bib) : m === 'finished' ? t.finished : t.racing;
      } else {
        const n = next.find((r) => r.gender === a.gender);
        status = n ? formatWeekday(n.race_date) : '–';
      }
      return { a, points, status, captain: a.id === captainId };
    });
  })();
  const max = Math.max(100, ...rows.map((r) => r.points ?? 0));
  return (
    <Card style={styles.list}>
      <ThemedText type="caption" themeColor="textSecondary" style={styles.listTitle}>
        {t.team.toUpperCase()}
      </ThemedText>
      {rows.map(({ a, points, status, captain }, i) => (
        <View key={a.id} style={[styles.athlete, i > 0 && styles.separator]} accessible accessibilityLabel={`${a.first_name} ${a.last_name}${captain ? `, ${strings.team.captain}` : ''}, ${status}`}>
          <View style={styles.nameCell}>
            {WIDE_FLAGS[a.nation] ? <Image source={WIDE_FLAGS[a.nation]} style={styles.flag} contentFit="cover" /> : <View style={styles.flag} />}
            <ThemedText type="small" numberOfLines={1} style={styles.shrink}>
              {a.first_name} {a.last_name}
            </ThemedText>
            {captain && (
              <View style={styles.cap}>
                <Text style={styles.capText}>C</Text>
              </View>
            )}
          </View>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, ((points ?? 0) / max) * 100))}%` }]} />
          </View>
          <ThemedText type={points !== null ? 'smallBold' : 'footnote'} themeColor={points !== null ? 'text' : 'textSecondary'} style={styles.points}>
            {status}
          </ThemedText>
        </View>
      ))}
    </Card>
  );
}

const shadow = { textShadowColor: 'rgba(0, 0, 0, 0.22)', textShadowRadius: 12 };

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    backgroundColor: '#2C5A9A',
  },
  top: {
    alignItems: 'center',
    paddingTop: Spacing.five,
    gap: 2,
  },
  name: {
    marginTop: Spacing.two,
    color: '#FFFFFF',
    fontSize: 25,
    fontWeight: 500,
    ...shadow,
  },
  number: {
    color: '#FFFFFF',
    fontSize: 92,
    lineHeight: 96,
    fontWeight: 200,
    letterSpacing: -4,
    fontVariant: ['tabular-nums'],
    ...shadow,
  },
  plus: {
    fontSize: 38,
    fontWeight: 300,
    letterSpacing: 0,
  },
  caption: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 600,
    ...shadow,
  },
  sub: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 14,
    fontWeight: 500,
    textAlign: 'center',
    ...shadow,
  },
  flake: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#FFFFFF',
  },
  list: {
    gap: 0,
  },
  listTitle: {
    fontWeight: 600,
    letterSpacing: 0.4,
    paddingBottom: Spacing.two,
  },
  athlete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 40,
  },
  separator: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.22)',
  },
  nameCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
  },
  shrink: {
    flexShrink: 1,
  },
  flag: {
    width: 18,
    height: 12,
    borderRadius: 2,
  },
  cap: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFD60A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capText: {
    fontSize: 9,
    fontWeight: 800,
    color: '#3A2C00',
  },
  bar: {
    width: 48,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#BFE6F8',
  },
  points: {
    minWidth: 58,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  actions: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
});

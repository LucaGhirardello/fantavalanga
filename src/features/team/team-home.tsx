// The Team screen of a saved team (SPEC 5b, H1 "Il numero gigante sopra la montagna",
// 16/11): the weekend's scene behind (H2) with falling snow, today's points huge and
// thin, then glass panels: "Gara di oggi", the lock, the team as a list with flags.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import { SceneBackdrop } from '@/grafica/scene-backdrop';
import { useScene } from '@/grafica/scene-context';
import { useAsync } from '@/hooks/use-async';
import { formatWeekday } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { loadTeamPoints } from '@/features/points/load-points';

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
  const insets = useSafeAreaInsets();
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
  // Before the first points: no big 0 (UX 18/11), the days to the next race instead.
  const nextDate = (data?.next ?? []).map((r) => r.race_date).sort()[0] ?? null;
  const daysToRace = nextDate ? Math.max(0, Math.round((Date.parse(`${nextDate}T12:00:00Z`) - Date.parse(`${romeToday()}T12:00:00Z`)) / 86_400_000)) : null;
  const countdown = !raceDay && !last && daysToRace !== null && daysToRace > 0;
  // P14 (prova del 23/11): the points of the last race, big, and the total beside them
  // (a tap opens the points race by race). No "giornata".
  const loadPts = useCallback(() => (hasPlayed ? loadTeamPoints(team.id) : Promise.resolve(null)), [hasPlayed, team.id]);
  const { data: pts } = useAsync(loadPts);
  const lastRace = pts?.rounds.flatMap((r) => r.races).sort((a, b) => b.date.localeCompare(a.date) || b.raceId - a.raceId)[0] ?? null;
  const number = raceDay ? summary.points : countdown ? daysToRace! : (lastRace?.points ?? last?.points ?? 0);
  const caption = raceDay ? t.today : countdown ? t.daysToRace(daysToRace!) : last ? t.lastRace : t.season;
  const total = pts?.total ?? (data?.played ?? []).reduce((s, r) => s + r.points, 0);
  const sub = data?.best ? t.leagueRank(data.best.my_rank!, data.best.name) : '';

  return (
    <View style={styles.fill}>
      <SceneBackdrop raceDay={raceDay} leader={data?.best?.my_rank === 1} />
      <Screen transparent>
        {/* Clear of the status bar (full screen on the iPhone home screen). */}
        {/* P13 (prova del 23/11): the photo in a circle at the top left, next to the team's
            name and its points; everything starts higher (P4). */}
        <View style={[styles.top, { paddingTop: insets.top + Spacing.two }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={strings.teamPhoto.title} onPress={() => router.push('/team-photo')}>
            <TeamPhoto url={photoUrl} name={team.name} size={60} ring="rgba(255,255,255,0.85)" />
          </Pressable>
          <View style={styles.flex}>
            <Text style={styles.name} accessibilityRole="header" numberOfLines={2}>
              {team.name}
            </Text>
            {sub !== '' && <Text style={styles.sub} numberOfLines={2}>{sub}</Text>}
          </View>
          <View style={styles.pointsBox}>
            <Text style={styles.number} accessibilityLabel={`${number} ${caption}`}>
              {raceDay && number > 0 ? <Text style={styles.plus}>+</Text> : null}
              {number}
            </Text>
            <Text style={styles.caption} numberOfLines={2}>{caption}</Text>
            {hasPlayed && (
              <Text style={styles.total} accessibilityRole="link" onPress={() => router.push('/points')}>
                {t.total(total)}
              </Text>
            )}
          </View>
        </View>

        <Glass tint={scene.info.glass}>
          {raceDay && <TodayCard lineup={lineup} captainId={captainId} today={today} />}
          {/* The main actions first, above the fold (UX 18/11), then the lock and the team. */}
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
          </View>
          {state.round && <LockRing round={state.round} editable={state.editable === true} unlockAt={state.unlock_at ?? null} />}
          <TeamList lineup={lineup} captainId={captainId} today={today} next={data?.next ?? []} showToday={hasToday || raceDay} />
          {hasPlayed && (
            <ThemedText type="linkPrimary" accessibilityRole="link" onPress={() => router.push('/points')} style={styles.center}>
              {strings.competition.points}
            </ThemedText>
          )}
        </Glass>
      </Screen>
    </View>
  );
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
      {/* Column title on the right when the dates are the next races (UX 18/11). */}
      <View style={styles.listHead}>
        <ThemedText type="caption" themeColor="textSecondary" style={styles.listTitle}>
          {t.team.toUpperCase()}
        </ThemedText>
        {rows.every((r) => r.points === null) && !showToday && (
          <ThemedText type="caption" themeColor="textSecondary" style={styles.listTitle}>
            {t.nextRaceColumn.toUpperCase()}
          </ThemedText>
        )}
      </View>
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
          {/* The bar only when there are points to show (an empty bar said nothing, UX 18/11). */}
          {points !== null && (
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, (points / max) * 100))}%` }]} />
            </View>
          )}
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
  listHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  fill: {
    flex: 1,
    backgroundColor: '#2C5A9A',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: Spacing.two,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 21,
    lineHeight: 25,
    fontWeight: 700,
    ...shadow,
  },
  pointsBox: {
    alignItems: 'flex-end',
    maxWidth: 112,
  },
  number: {
    color: '#FFFFFF',
    fontSize: 52,
    lineHeight: 56,
    fontWeight: 300,
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
    ...shadow,
  },
  plus: {
    fontSize: 26,
    fontWeight: 300,
    letterSpacing: 0,
  },
  caption: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 600,
    textAlign: 'right',
    ...shadow,
  },
  total: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 700,
    marginTop: 2,
    textAlign: 'right',
    ...shadow,
  },
  sub: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    fontWeight: 500,
    ...shadow,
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

import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';

import { Bib } from '@/components/bib';
import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { genderLabel } from '@/i18n';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useNow } from '@/features/team/lock-ring';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { isoToRomeTime } from '@/lib/rome-time';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';
import { romeTenOClock } from '@/sync/season-scores';

import { estimateStart, raceMoment, type StartEstimate } from './estimate';
import { liveSummary, type LiveResult } from './live';

const t = strings.today;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

export async function loadToday() {
  const races = must(
    await supabase
      .from('races')
      .select('id, start_time, run2_time, status, results_official, location, discipline, gender, rounds(number)')
      .eq('race_date', todayInItaly())
      .neq('status', 'cancelled')
      .order('start_time', { nullsFirst: false }),
    'read today races',
  );
  if (races.length === 0) return { races, bibs: [], results: [] as LiveResult[] };
  const ids = races.map((r) => r.id);
  const [bibs, results, scores] = await Promise.all([
    supabase.from('race_start_list').select('race_id, athlete_id, bib').in('race_id', ids),
    supabase.from('race_results').select('race_id, athlete_id, rank, status').in('race_id', ids),
    supabase.from('athlete_race_scores').select('race_id, athlete_id, total').in('race_id', ids),
  ]);
  const totals = new Map(must(scores, 'read scores').map((s) => [`${s.race_id}:${s.athlete_id}`, s.total]));
  return {
    races,
    bibs: must(bibs, 'read start lists'),
    results: must(results, 'read results')
      .filter((r) => ids.includes(r.race_id))
      .map((r): LiveResult => ({ ...r, total: totals.get(`${r.race_id}:${r.athlete_id}`) ?? null })),
  };
}

export type TodayData = Awaited<ReturnType<typeof loadToday>>;

/**
 * Today's races, start lists and results; read again every 2 minutes while a race
 * is on (the import runs every 5). Shared by the "Oggi" strip and the giant number (H1).
 */
export function useToday(firstRound: number | null, teamId: number | null = null) {
  const now = useNow(20_000);
  const { data: raw, reload } = useAsync(loadToday, { refreshOnFocus: true });
  // Late entry (17/12/2026): a team that joined a running round plays only the races
  // starting after its own lock (teams.late_lock_at): today's earlier races are not its.
  const [lateLock, setLateLock] = useState<number | null>(null);
  useEffect(() => {
    if (teamId === null) return;
    let active = true;
    void supabase
      .from('teams')
      .select('late_lock_at')
      .eq('id', teamId)
      .maybeSingle()
      .then(({ data }) => active && setLateLock(data?.late_lock_at ? Date.parse(data.late_lock_at) : null));
    return () => {
      active = false;
    };
  }, [teamId, firstRound]);
  const races = (raw?.races ?? []).filter((r) => {
    const round = r.rounds?.number ?? 0;
    if (firstRound === null || round < firstRound) return false;
    if (round === firstRound && lateLock !== null) return (r.start_time ? Date.parse(r.start_time) : romeTenOClock(todayInItaly())) > lateLock;
    return true;
  });
  // Only the start lists and results of the races the team plays (the big number counted
  // every race of the day, also those before the team joined: seen on 18/12/2026).
  const ids = new Set(races.map((r) => r.id));
  const data = raw && { ...raw, bibs: raw.bibs.filter((b) => ids.has(b.race_id)), results: raw.results.filter((r) => ids.has(r.race_id)) };
  const live = races.some((r) => {
    const m = raceMoment(r, now);
    // From a little before the start until results are official.
    return (m !== 'finished' && m !== 'cancelled' && r.start_time !== null && now > Date.parse(r.start_time) - 20 * 60_000) || (m === 'finished' && !r.results_official);
  });
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => void reload(), 120_000);
    return () => clearInterval(id);
  }, [live, reload]);
  return { data, races, now, live };
}

interface Props {
  /** The athletes playing this round, in lineup order. */
  lineup: ListedAthlete[];
  captainId: number | null;
  /** From useToday(). */
  today: ReturnType<typeof useToday>;
}

/**
 * On race days, at the top of the team screen (SPEC 5b, C1): the run times and
 * my athletes with their bib and when they should start. Estimated from the
 * start list, never from the FIS live timing.
 */
export function TodayCard({ lineup, captainId, today }: Props) {
  const theme = useTheme();
  const { data, races, now, live } = today;

  const mineIds = lineup.map((a) => a.id);
  const summary = liveSummary(data?.results ?? [], mineIds, captainId);
  const celebrateKey = summary.celebrate.join(',');
  const [party, setParty] = useState(false);
  // Confetti once per race, the first time this phone sees the podium or the captain's win.
  useEffect(() => {
    if (celebrateKey === '') return;
    let cancelled = false;
    (async () => {
      for (const raceId of celebrateKey.split(',')) {
        const key = `skigame.celebrated.${raceId}`;
        const seen = await AsyncStorage.getItem(key).catch(() => '1');
        if (!seen && !cancelled) {
          await AsyncStorage.setItem(key, '1').catch(() => {});
          setParty(true);
          setTimeout(() => setParty(false), 2600);
          return;
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [celebrateKey]);

  if (!data || races.length === 0 || lineup.length === 0) return null;
  const hasResults = data.results.some((r) => mineIds.includes(r.athlete_id));
  const nameOf = (id: number) => {
    const a = lineup.find((x) => x.id === id);
    return a ? `${a.first_name} ${a.last_name}` : '';
  };

  const phaseText = (e: StartEstimate) =>
    e.phase === 'later' ? t.later(isoToRomeTime(new Date(e.at).toISOString())) : e.phase === 'soon' ? t.soon(e.minutes) : e.phase === 'now' ? t.now : t.done;

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <ThemedText type="smallBold" themeColor="accent" style={[styles.kicker, styles.flex]} accessibilityRole="header">
          {t.title(races.length).toUpperCase()}
        </ThemedText>
        {hasResults && (
          <View style={styles.total} accessible accessibilityLabel={`${t.todayPoints}: ${summary.points}`}>
            <ThemedText type="caption" themeColor="textSecondary">
              {t.todayPoints}
            </ThemedText>
            <RollingNumber value={summary.points} />
          </View>
        )}
      </View>
      {summary.winners.map((w) => (
        <Animated.View key={`${w.raceId}-${w.athleteId}`} entering={ZoomIn.springify().damping(14)} style={[styles.winner, { backgroundColor: '#F2C14E' }]}>
          <ThemedText type="smallBold" style={styles.winnerText} accessibilityLiveRegion="polite">
            🏆 {w.captain ? t.winsCaptain(nameOf(w.athleteId), w.points, w.points * 2) : t.wins(nameOf(w.athleteId), w.points)}
          </ThemedText>
        </Animated.View>
      ))}
      {races.map((race, index) => {
        const moment = raceMoment(race, now);
        const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
        const gender = genderLabel(race.gender, strings.genders[race.gender]);
        const mine = lineup.filter((a) => a.gender === race.gender);
        const bibs = new Map(data.bibs.filter((b) => b.race_id === race.id).map((b) => [b.athlete_id, b.bib]));
        const raceResults = new Map(data.results.filter((r) => r.race_id === race.id).map((r) => [r.athlete_id, r]));
        // Before the results: the start list. After: my athletes with a result, best first.
        const starters = (raceResults.size > 0 ? mine.filter((a) => raceResults.has(a.id) || bibs.has(a.id)) : mine.filter((a) => bibs.has(a.id))).sort(
          (a, b) => (raceResults.get(a.id)?.rank ?? 999) - (raceResults.get(b.id)?.rank ?? 999) || (bibs.get(a.id) ?? 999) - (bibs.get(b.id) ?? 999),
        );
        const times = race.start_time
          ? race.run2_time
            ? t.twoRuns(isoToRomeTime(race.start_time), isoToRomeTime(race.run2_time))
            : t.oneRun(isoToRomeTime(race.start_time))
          : t.timeUnknown;
        return (
          <View key={race.id} style={[styles.race, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.backgroundSelected }]}>
            <ThemedText type="smallBold">{t.raceTitle(discipline, gender, race.location)}</ThemedText>
            <ThemedText type="footnote" themeColor="textSecondary">
              {times}
            </ThemedText>

            {moment === 'finished' && raceResults.size === 0 ? null : bibs.size === 0 && raceResults.size === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t.noStartList}
              </ThemedText>
            ) : starters.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t.noneOfYours}
              </ThemedText>
            ) : (
              starters.map((a) => {
                const bib = bibs.get(a.id) ?? 0;
                const result = raceResults.get(a.id);
                const estimate =
                  !result && bib > 0 && race.start_time && (moment === 'before' || moment === 'run1') ? estimateStart(race.start_time, bib, now) : null;
                const when = result
                  ? [
                      result.status === 'OK' && result.rank ? t.rank(result.rank) : strings.resultStatus[result.status] || result.status,
                      result.total !== null ? strings.story.points(result.total * (a.id === captainId ? 2 : 1)) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : estimate
                    ? phaseText(estimate)
                    : '';
                const hot = estimate?.phase === 'now' || estimate?.phase === 'soon';
                const name = `${a.first_name} ${a.last_name}`;
                return (
                  <View key={a.id} style={styles.row} accessible accessibilityLabel={t.rowLabel(name, bib, when)}>
                    <Bib value={bib || null} highlight={hot} />
                    <View style={styles.flex}>
                      <ThemedText type="small" numberOfLines={1}>
                        {name}
                        {a.id === captainId ? <ThemedText type="footnote" themeColor="accent">{`  ${t.captain}`}</ThemedText> : null}
                      </ThemedText>
                      {when !== '' && (
                        <ThemedText type="footnote" themeColor={hot ? 'accent' : 'textSecondary'}>
                          {when}
                        </ThemedText>
                      )}
                    </View>
                  </View>
                );
              })
            )}

            {moment === 'between' && (
              <ThemedText type="footnote" themeColor="textSecondary">
                {t.between}
              </ThemedText>
            )}
            {(moment === 'between' || moment === 'run2') && (
              <ThemedText type="footnote" themeColor="textSecondary">
                {t.run2Note}
              </ThemedText>
            )}
            <PressableScale
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })}
              style={styles.link}>
              <ThemedText type="linkPrimary">{moment === 'finished' ? t.finished : t.open} ›</ThemedText>
            </PressableScale>
          </View>
        );
      })}
      <ThemedText type="caption" themeColor="textSecondary">
        {live ? `${t.estimate} ${t.live}.` : t.estimate}
      </ThemedText>
      {party && <Confetti />}
    </Card>
  );
}

/** Today's points rolling up to the new value when they change (C2). */
function RollingNumber({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduceMotion || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const began = Date.now();
    const id = setInterval(() => {
      const k = Math.min(1, (Date.now() - began) / 700);
      setShown(Math.round(start + (value - start) * (1 - (1 - k) ** 3)));
      if (k === 1) {
        clearInterval(id);
        from.current = value;
      }
    }, 30);
    return () => clearInterval(id);
  }, [value, reduceMotion]);
  return (
    <ThemedText type="subtitle" themeColor="accent" style={styles.rolling}>
      {shown}
    </ThemedText>
  );
}

const CONFETTI = ['#8FD3F4', '#F2C14E', '#D62839', '#FFFFFF', '#0E2240'];

/** Snow-and-gold confetti over the card when the captain wins or one of mine is on the podium. */
function Confetti() {
  const reduceMotion = useReducedMotion();
  if (reduceMotion) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 24 }, (_, i) => (
        <Flake key={i} left={`${(i * 37) % 100}%`} delay={(i % 8) * 70} colour={CONFETTI[i % CONFETTI.length]} />
      ))}
    </View>
  );
}

function Flake({ left, delay, colour }: { left: `${number}%`; delay: number; colour: string }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.set(withDelay(delay, withTiming(1, { duration: 1800 })));
  }, [y, delay]);
  const style = useAnimatedStyle(() => ({ opacity: 1 - y.value * 0.9, transform: [{ translateY: y.value * 260 }, { rotate: `${y.value * 540}deg` }] }));
  return <Animated.View style={[styles.flake, { left, backgroundColor: colour }, style]} />;
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  total: {
    alignItems: 'flex-end',
  },
  rolling: {
    fontVariant: ['tabular-nums'],
  },
  winner: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  winnerText: {
    color: '#0E2240',
  },
  flake: {
    position: 'absolute',
    top: -8,
    width: 7,
    height: 7,
    borderRadius: 2,
  },
  kicker: {
    letterSpacing: 0.6,
  },
  race: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + Spacing.one,
    paddingVertical: Spacing.one,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  link: {
    paddingVertical: Spacing.one,
    alignSelf: 'flex-start',
  },
});

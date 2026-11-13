import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { PressableScale } from '@/components/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useNow } from '@/features/team/lock-ring';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { isoToRomeTime } from '@/lib/rome-time';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

import { estimateStart, raceMoment, type StartEstimate } from './estimate';

const t = strings.today;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

async function loadToday() {
  const races = must(
    await supabase
      .from('races')
      .select('id, start_time, run2_time, status, location, discipline, gender, rounds(number)')
      .eq('race_date', todayInItaly())
      .neq('status', 'cancelled')
      .order('start_time', { nullsFirst: false }),
    'read today races',
  );
  if (races.length === 0) return { races, bibs: [] };
  const bibs = must(
    await supabase.from('race_start_list').select('race_id, athlete_id, bib').in('race_id', races.map((r) => r.id)),
    'read start lists',
  );
  return { races, bibs };
}

interface Props {
  /** The athletes playing this round, in lineup order. */
  lineup: ListedAthlete[];
  captainId: number | null;
  /** The team's first round: before it, today's races do not count for the team. */
  firstRound: number | null;
}

/**
 * On race days, at the top of the team screen (SPEC 5b, C1): the run times and
 * my athletes with their bib and when they should start. Estimated from the
 * start list, never from the FIS live timing.
 */
export function TodayCard({ lineup, captainId, firstRound }: Props) {
  const theme = useTheme();
  const now = useNow(20_000);
  const { data } = useAsync(loadToday, { refreshOnFocus: true });

  const races = (data?.races ?? []).filter((r) => firstRound !== null && (r.rounds?.number ?? 0) >= firstRound);
  if (!data || races.length === 0 || lineup.length === 0) return null;

  const phaseText = (e: StartEstimate) =>
    e.phase === 'later' ? t.later(isoToRomeTime(new Date(e.at).toISOString())) : e.phase === 'soon' ? t.soon(e.minutes) : e.phase === 'now' ? t.now : t.done;

  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold" themeColor="accent" style={styles.kicker} accessibilityRole="header">
        {t.title.toUpperCase()}
      </ThemedText>
      {races.map((race, index) => {
        const moment = raceMoment(race, now);
        const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
        const gender = (strings.genders[race.gender] ?? race.gender).toLowerCase();
        const mine = lineup.filter((a) => a.gender === race.gender);
        const bibs = new Map(data.bibs.filter((b) => b.race_id === race.id).map((b) => [b.athlete_id, b.bib]));
        const starters = mine
          .filter((a) => bibs.has(a.id))
          .sort((a, b) => bibs.get(a.id)! - bibs.get(b.id)!);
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

            {moment === 'finished' ? null : bibs.size === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t.noStartList}
              </ThemedText>
            ) : starters.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t.noneOfYours}
              </ThemedText>
            ) : (
              starters.map((a) => {
                const bib = bibs.get(a.id)!;
                const estimate = race.start_time && (moment === 'before' || moment === 'run1') ? estimateStart(race.start_time, bib, now) : null;
                const when = estimate ? phaseText(estimate) : '';
                const hot = estimate?.phase === 'now' || estimate?.phase === 'soon';
                const name = `${a.first_name} ${a.last_name}`;
                return (
                  <View key={a.id} style={styles.row} accessible accessibilityLabel={t.rowLabel(name, bib, when)}>
                    <View style={[styles.bib, { backgroundColor: hot ? theme.accent : theme.backgroundSelected }]}>
                      <ThemedText type="smallBold" style={{ color: hot ? theme.onAccent : theme.text }}>
                        {bib}
                      </ThemedText>
                    </View>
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
        {t.estimate}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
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
  bib: {
    minWidth: 38,
    height: 32,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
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

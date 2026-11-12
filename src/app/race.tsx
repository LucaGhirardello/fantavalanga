import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { raceTitle } from '@/features/admin/race-label';
import { loadRaceDetail } from '@/features/races/api';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.race;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** One race: results, the points of every athlete and the bonuses (readable by everyone). */
export default function RaceScreen() {
  return (
    <Sheet title={t.title}>
      <RaceDetails />
    </Sheet>
  );
}

function RaceDetails() {
  const theme = useTheme();
  const raceId = Number(useLocalSearchParams<{ id: string }>().id);
  const { state } = useTeam();
  const load = useCallback(() => loadRaceDetail(raceId), [raceId]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const { race, rows, juryLabels, startList } = data;
  const mine = new Set(state?.lineup?.map((l) => l.athlete_id) ?? []);
  const label = (code: string) => strings.scoreCodes[code] ?? juryLabels[code] ?? code;
  const info = [
    race.round_number ? strings.points.round(race.round_number) : null,
    formatWeekday(race.race_date),
    race.start_time
      ? race.run2_time
        ? t.runs(isoToRomeTime(race.start_time), isoToRomeTime(race.run2_time))
        : isoToRomeTime(race.start_time)
      : null,
    race.is_world_champs ? strings.calendar.worlds : null,
    race.is_finals ? strings.calendar.finals : null,
  ].filter(Boolean);

  return (
    <Screen>
      <Stack.Screen options={{ title: raceTitle(race) }} />
      <ThemedText type="small" themeColor="textSecondary">
        {info.join(' · ')}
      </ThemedText>
      {race.status === 'cancelled' && <ThemedText>{t.cancelled}</ThemedText>}
      {race.status !== 'cancelled' && (race.watch_channel || race.watch_url) && (
        <Card style={styles.watch}>
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.whereToWatch}
          </ThemedText>
          {race.watch_channel && <ThemedText type="smallBold">{race.watch_channel}</ThemedText>}
          {race.watch_url && (
            <Button
              label={race.watch_channel ? t.watchLiveOn(race.watch_channel) : t.watchLive}
              variant="secondary"
              onPress={() => void Linking.openURL(race.watch_url!)}
            />
          )}
        </Card>
      )}
      {race.status !== 'cancelled' && rows.length === 0 && (
        <StartList entries={startList} mine={mine} />
      )}
      {rows.length > 0 && (
        <ThemedText type="smallBold" accessibilityRole="header">
          {t.results}
        </ThemedText>
      )}
      {rows.length > 0 && !race.results_official && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.provisional}
        </ThemedText>
      )}
      <View>
        {rows.map((row) => {
          const inTeam = mine.has(row.athlete_id);
          return (
            <Pressable
              key={row.athlete_id}
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/athlete', params: { id: String(row.athlete_id) } })}
              style={[
                styles.row,
                { borderBottomColor: theme.backgroundSelected },
                inTeam && { backgroundColor: theme.backgroundElement },
              ]}>
              <ThemedText type="smallBold" style={styles.rank}>
                {row.rank ?? '–'}
              </ThemedText>
              <View style={styles.flex}>
                <ThemedText type={inTeam ? 'smallBold' : 'small'}>
                  {row.name} ({row.nation})
                </ThemedText>
                {(row.status !== 'OK' || row.items.length > 0 || inTeam) && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {[
                      row.status !== 'OK' ? strings.resultStatus[row.status] || row.status : null,
                      row.injury_dnf ? t.injury : null,
                      ...row.items.filter((i) => i.code !== row.status).map((i) => `${label(i.code)} ${signed(i.points)}`),
                      inTeam ? t.inTeam : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </ThemedText>
                )}
              </View>
              <ThemedText type="smallBold">{row.total === null ? '' : t.points(row.total)}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

interface StartEntry {
  athlete_id: number;
  bib: number;
  name: string;
  nation: string;
}

/** Before the race: who starts and with which bib, your athletes first (SPEC 5b, B7). */
function StartList({ entries, mine }: { entries: StartEntry[]; mine: Set<number> }) {
  const theme = useTheme();
  if (entries.length === 0) {
    return (
      <>
        <ThemedText>{t.noResults}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.startListSoon}
        </ThemedText>
      </>
    );
  }
  const yours = entries.filter((e) => mine.has(e.athlete_id));
  const line = (e: StartEntry, highlight: boolean) => (
    <Pressable
      key={e.athlete_id}
      accessibilityRole="link"
      accessibilityLabel={`${e.name}, ${t.bib(e.bib)}`}
      onPress={() => router.push({ pathname: '/athlete', params: { id: String(e.athlete_id) } })}
      style={[styles.row, { borderBottomColor: theme.backgroundSelected }]}>
      <View style={[styles.bib, { backgroundColor: highlight ? theme.accent : theme.backgroundSelected }]}>
        <ThemedText type="smallBold" style={{ color: highlight ? theme.onAccent : theme.text }}>
          {e.bib}
        </ThemedText>
      </View>
      <ThemedText type={highlight ? 'smallBold' : 'small'} style={styles.flex} numberOfLines={1}>
        {e.name} ({e.nation})
      </ThemedText>
    </Pressable>
  );
  return (
    <>
      <ThemedText type="smallBold" accessibilityRole="header">
        {t.startList}
      </ThemedText>
      {mine.size > 0 && (
        <Card style={styles.yours}>
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.yours}
          </ThemedText>
          {yours.length === 0 ? <ThemedText type="small">{t.yoursNone}</ThemedText> : yours.map((e) => line(e, true))}
        </Card>
      )}
      <View>{entries.map((e) => line(e, false))}</View>
    </>
  );
}

const styles = StyleSheet.create({
  watch: {
    gap: Spacing.two,
  },
  yours: {
    gap: 0,
  },
  bib: {
    minWidth: 34,
    height: 28,
    borderRadius: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  rank: {
    width: 28,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
});

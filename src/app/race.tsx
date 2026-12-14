import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { Bib } from '@/components/bib';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Flag } from '@/components/flag';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import { raceTitle } from '@/features/admin/race-label';
import { labelKind } from '@/features/points/breakdown';
import { PointsLabel } from '@/features/points/points-label';
import { loadRaceDetail } from '@/features/races/api';
import type { DetailRow } from '@/features/races/race-detail';
import { useNow } from '@/features/team/lock-ring';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.race;

/** One race: results, the points of every athlete and the bonuses (readable by everyone). */
export default function RaceScreen() {
  return (
    <Sheet title={t.title}>
      <RaceDetails />
    </Sheet>
  );
}

function RaceDetails() {
  const raceId = Number(useLocalSearchParams<{ id: string }>().id);
  const { state } = useTeam();
  const load = useCallback(() => loadRaceDetail(raceId), [raceId]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  const now = useNow(60_000);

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
        <StartList entries={startList} mine={mine} started={race.start_time !== null && Date.parse(race.start_time) <= now} />
      )}
      {rows.length > 0 && (
        <Results rows={rows} mine={mine} label={label} provisional={!race.results_official} />
      )}
    </Screen>
  );
}

/** Gold, silver and bronze for the podium. */
const MEDALS: Record<number, string> = { 1: '#E0B23A', 2: '#C9D2DC', 3: '#D08B4F' };
/** A darker panel than the cards, as in «I miei punti»: many small numbers over the scene. */
const PANEL = 'rgba(12, 26, 54, 0.82)';
const MINE = 'rgba(143, 211, 244, 0.16)';

/**
 * The results as a table (03/12): position (medals for the podium), flag, name with the
 * bonus and malus labels, FantaValanga points on the right. Your athletes first in their own
 * box; the athletes without a position (did not finish, disqualified…) in a group at the end.
 */
function Results({ rows, mine, label, provisional }: { rows: DetailRow[]; mine: Set<number>; label: (code: string) => string; provisional: boolean }) {
  const ranked = rows.filter((r) => r.rank !== null);
  const unranked = rows.filter((r) => r.rank === null);
  const yours = rows.filter((r) => mine.has(r.athlete_id));
  return (
    <>
      <ThemedText type="smallBold" accessibilityRole="header">
        {t.results}
      </ThemedText>
      {provisional && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.provisional}
        </ThemedText>
      )}
      <ThemedText type="footnote" themeColor="textSecondary">
        {t.pointsNote}
      </ThemedText>
      {yours.length > 0 && (
        <View style={styles.panel}>
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.panelTitle}>
            {t.yours}
          </ThemedText>
          {yours.map((row) => (
            <ResultRow key={row.athlete_id} row={row} label={label} />
          ))}
        </View>
      )}
      <View style={styles.panel}>
        <View style={styles.headRow} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ThemedText type="caption" themeColor="textSecondary" style={styles.rankCell}>
            {t.colRank}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.flex}>
            {t.colAthlete}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {t.colPoints}
          </ThemedText>
        </View>
        {ranked.map((row) => (
          <ResultRow key={row.athlete_id} row={row} label={label} mine={mine.has(row.athlete_id)} />
        ))}
        {unranked.length > 0 && (
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.groupTitle} accessibilityRole="header">
            {t.unranked}
          </ThemedText>
        )}
        {unranked.map((row) => (
          <ResultRow key={row.athlete_id} row={row} label={label} mine={mine.has(row.athlete_id)} />
        ))}
      </View>
    </>
  );
}

function ResultRow({ row, label, mine = false }: { row: DetailRow; label: (code: string) => string; mine?: boolean }) {
  const theme = useTheme();
  const medal = row.rank !== null ? MEDALS[row.rank] : undefined;
  const status = row.status !== 'OK' ? strings.resultStatus[row.status] || row.status : null;
  // The malus that is the result itself ("Non arrivato") is already the status line.
  const extras = row.items.filter((i) => i.code !== row.status);
  const total = row.total;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/athlete', params: { id: String(row.athlete_id) } })}
      style={({ pressed }) => [styles.resultRow, mine && { backgroundColor: MINE }, pressed && styles.pressed]}>
      <View style={styles.rankCell}>
        {medal ? (
          <View style={[styles.medal, { backgroundColor: medal }]}>
            <ThemedText type="smallBold" style={styles.medalText}>
              {row.rank}
            </ThemedText>
          </View>
        ) : (
          <ThemedText type="smallBold" themeColor={row.rank === null ? 'textSecondary' : undefined}>
            {row.rank ?? '–'}
          </ThemedText>
        )}
      </View>
      <Flag nation={row.nation} />
      <View style={[styles.flex, styles.who]}>
        <View style={styles.nameRow}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.shrink}>
            {row.name}
          </ThemedText>
          {mine && (
            <View style={[styles.badge, { backgroundColor: theme.accent }]}>
              <ThemedText type="caption" style={{ color: theme.onAccent, fontWeight: 700 }}>
                {t.mineBadge}
              </ThemedText>
            </View>
          )}
        </View>
        {(status || row.injury_dnf) && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {[status, row.injury_dnf ? t.injury : null].filter(Boolean).join(' · ')}
          </ThemedText>
        )}
        {extras.length > 0 && (
          <View style={styles.labels}>
            {/* With extras the total is no longer the position's points: show them first, so
                the labels add up to the number on the right (Piazzamento +45, +10, +10 = 65). */}
            {row.rank !== null && total !== null && (
              <PointsLabel code="BASE" text={label('BASE')} points={total - extras.reduce((sum, i) => sum + i.points, 0)} kind="position" />
            )}
            {extras.map((item, i) => (
              <PointsLabel key={i} code={item.code} text={label(item.code)} points={item.points} kind={labelKind(item.code, item.points)} />
            ))}
          </View>
        )}
      </View>
      {total === null ? (
        <ThemedText type="footnote" themeColor="textSecondary">
          {t.pending}
        </ThemedText>
      ) : (
        <ThemedText style={[styles.points, total < 0 && { color: theme.danger }]}>{total < 0 ? `−${-total}` : total}</ThemedText>
      )}
    </Pressable>
  );
}

interface StartEntry {
  athlete_id: number;
  bib: number;
  name: string;
  nation: string;
}

/** Before the race: who starts and with which bib, your athletes first (SPEC 5b, B7). */
function StartList({ entries, mine, started }: { entries: StartEntry[]; mine: Set<number>; started: boolean }) {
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
      <Bib value={e.bib} highlight={highlight} />
      {/* The flag, as in the results (Luca, 14/12/2026). */}
      <Flag nation={e.nation} />
      <ThemedText type={highlight ? 'smallBold' : 'small'} style={styles.flex} numberOfLines={1}>
        {e.name}
      </ThemedText>
    </Pressable>
  );
  return (
    <>
      {started && <ThemedText>{t.inProgress}</ThemedText>}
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
  panel: {
    borderRadius: Radius.card,
    backgroundColor: PANEL,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  panelTitle: {
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.two,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.2)',
  },
  groupTitle: {
    paddingHorizontal: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: 10,
    minHeight: MinTouch,
  },
  pressed: {
    opacity: 0.7,
  },
  rankCell: {
    width: 30,
    alignItems: 'center',
    textAlign: 'center',
  },
  medal: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medalText: {
    color: '#1A1A1A',
  },
  who: {
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  shrink: {
    flexShrink: 1,
  },
  badge: {
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
  },
  labels: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: 2,
  },
  points: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 800,
    minWidth: 40,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});

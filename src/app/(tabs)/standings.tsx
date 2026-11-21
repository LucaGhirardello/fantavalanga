import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { Message, Screen } from '@/components/screen';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { loadPeriods, loadStandings, type StandingKind } from '@/features/standings/api';
import { rankChanges } from '@/features/standings/movement';
import { monthLabel } from '@/features/standings/periods';
import { Podium, StandingRowView, StandingsList } from '@/features/standings/standings-list';
import { loadMyLeagues } from '@/features/leagues/api';
import { MyLeaguesStandings } from '@/features/standings/my-leagues-standings';
import { SuperLeagueList } from '@/features/standings/super-league-list';
import { useTeam } from '@/features/team/team-context';
import { useAuth } from '@/lib/auth';
import { usePullRefresh } from '@/components/pull-refresh';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { selectionHaptic } from '@/lib/haptics';

const t = strings.standings;
// "Gara" instead of "Giornata" (Luca, 16/11): one standing per race, as FIS counts them.
const KINDS: { kind: StandingKind; label: string }[] = [
  { kind: 'general', label: t.total },
  { kind: 'race', label: t.race },
  { kind: 'month', label: t.month },
  { kind: 'worlds', label: t.worlds },
];

type Section = 'leagues' | 'superLeague' | 'general';
const SECTIONS: Section[] = ['leagues', 'superLeague', 'general'];

/**
 * Three sections (Luca, 21/11): your leagues, Super Lega and the general standings
 * (total, race, month and World Championships; D1), readable without signing in:
 * podium, arrows with the change, your row pinned at the bottom.
 */
export default function StandingsScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const { state } = useTeam();
  const myTeamId = state?.team?.id ?? null;
  const loadLeagues = useCallback(() => (session && myTeamId ? loadMyLeagues() : Promise.resolve([])), [session, myTeamId]);
  const leagues = useAsync(loadLeagues, { refreshOnFocus: true });
  const [picked, setPicked] = useState<Section | null>(null);
  // Your leagues first when you have some, otherwise the general standings.
  const section: Section = picked ?? (leagues.data && leagues.data.length > 0 ? 'leagues' : 'general');
  const periods = useAsync(loadPeriods, { refreshOnFocus: true });
  const [kind, setKind] = useState<StandingKind>('general');
  const [raceId, setRaceId] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [tieOpen, setTieOpen] = useState(false);

  const races = periods.data?.races ?? [];
  const months = periods.data?.months ?? [];
  const raceRef = raceId ?? races.at(-1)?.id ?? null;
  const race = races.find((r) => r.id === raceRef) ?? null;
  const monthValue = month ?? months.at(-1) ?? null;
  const ref = kind === 'race' ? raceRef : kind === 'month' ? monthValue : null;

  const load = useCallback(() => loadStandings(kind, ref, myTeamId), [kind, ref, myTeamId]);
  const standings = useAsync(load, { refreshOnFocus: true });
  const refresh = usePullRefresh(() => Promise.all([periods.reload(), standings.reload(), leagues.reload()]));
  const general = section === 'general';
  const rows = standings.data;
  const changes = useMemo(() => (kind === 'general' && rows ? rankChanges(rows) : undefined), [kind, rows]);
  const mine = rows?.find((r) => r.team_id === myTeamId);
  // No "Re della giornata" any more (Luca, 16/11); the king of the month stays.
  const king = kind === 'month' ? t.kingMonth : undefined;

  if (periods.error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={periods.reload} />
      </Message>
    );
  }

  return (
    <Screen
      title={strings.tabs.standings}
      refreshControl={refresh}
      // A race chosen: its venue's scene behind the page.
      scene={general && kind === 'race' ? (race?.sfondo ?? null) : null}
      // Your row pinned at the bottom only when it is not already in view: not on the
      // podium and in a list long enough to scroll (UX 18/11).
      footer={
        general && mine && mine.rank > 3 && (rows?.length ?? 0) > 8 ? (
          <View style={[styles.pinned, { backgroundColor: theme.bar, borderTopColor: theme.barBorder }]}>
            <View style={styles.pinnedInner}>
              <StandingRowView row={mine} mine change={changes?.get(mine.team_id) ?? 0} king={king && mine.rank === 1 ? king : undefined} />
            </View>
          </View>
        ) : undefined
      }>
      <View accessibilityRole="tablist" style={[styles.segments, { backgroundColor: theme.backgroundSelected }]}>
        {SECTIONS.map((k) => {
          const on = section === k;
          return (
            <PressableScale
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                selectionHaptic();
                setPicked(k);
              }}
              style={[styles.segment, on && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type={on ? 'smallBold' : 'small'} numberOfLines={1}>
                {t.sections[k]}
              </ThemedText>
            </PressableScale>
          );
        })}
      </View>
      {section === 'leagues' && <MyLeaguesStandings leagues={session ? (leagues.data ?? null) : []} myTeamId={myTeamId} />}
      {section === 'superLeague' && <SuperLeagueList />}
      {general && (
      <>
      <View accessibilityRole="tablist" style={styles.wrap}>
        {KINDS.map((k) => (
          <Chip
            key={k.kind}
            label={k.label}
            selected={kind === k.kind}
            onPress={() => {
              selectionHaptic();
              setKind(k.kind);
            }}
          />
        ))}
      </View>
      {kind === 'race' && races.length > 0 && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wrap}>
            {races.map((r) => (
              <Chip key={r.id} label={t.raceLabel(r.number, r.location, r.discipline, r.gender)} selected={race?.id === r.id} onPress={() => setRaceId(r.id)} />
            ))}
          </ScrollView>
          {race && (
            <ThemedText type="small" themeColor="textSecondary">
              {t.raceTitle(
                strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline,
                race.gender,
                race.location,
                race.race_date,
              )}
            </ThemedText>
          )}
        </>
      )}
      {kind === 'month' && months.length > 0 && (
        <View style={styles.wrap}>
          {months.map((m) => (
            <Chip key={m} label={monthLabel(m)} selected={monthValue === m} onPress={() => setMonth(m)} />
          ))}
        </View>
      )}

      {standings.error ? (
        <View style={styles.block}>
          <ThemedText>{t.loadError}</ThemedText>
          <Button label={strings.athletes.retry} variant="secondary" onPress={standings.reload} />
        </View>
      ) : !rows ? (
        <View style={styles.center}>
          <Snowball />
        </View>
      ) : rows.length === 0 ? (
        kind === 'worlds' ? (
          <ThemedText>{t.worldsEmpty}</ThemedText>
        ) : (
          <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />
        )
      ) : (
        <>
          <Podium key={`${kind}:${ref}`} rows={rows} myTeamId={myTeamId} />
          {/* The podium shows the first three: the list goes on from the fourth (UX 18/11). */}
          {rows.length > 3 && <StandingsList rows={rows.slice(3)} myTeamId={myTeamId} king={king} changes={changes} />}
        </>
      )}

      </>
      )}

      {/* The tie-break rule on request, not always on screen (UX 18/11). */}
      {section !== 'superLeague' && (
      <PressableScale accessibilityRole="button" onPress={() => setTieOpen((o) => !o)} style={styles.tieRow}>
        <Ionicons name="information-circle-outline" size={18} color={theme.textSecondary} />
        <ThemedText type="footnote" themeColor="textSecondary">
          {tieOpen ? t.tieBreak : t.tieBreakAsk}
        </ThemedText>
      </PressableScale>
      )}
      <Card onPress={() => router.push('/athletes')}>
        <View style={styles.linkRow}>
          <Ionicons name="trending-up" size={22} color={theme.accent} />
          <ThemedText type="smallBold" style={styles.flex}>
            {strings.menu.athletes}
          </ThemedText>
          <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: 'row',
    padding: Spacing.half,
    borderRadius: Radius.small,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small - 2,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  block: {
    gap: Spacing.two,
  },
  center: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  tieRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
    minHeight: 32,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  pinned: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pinnedInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});

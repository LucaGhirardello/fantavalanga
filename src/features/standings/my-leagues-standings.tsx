import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { shownLeague, useBlocks } from '@/features/block/blocks';
import { LeaguePhoto } from '@/features/league-photo/league-photo';
import { loadLeague, type League } from '@/features/leagues/api';
import { useAsync } from '@/hooks/use-async';

import { Podium, StandingsList } from './standings-list';

const t = strings.standings;

/**
 * Standings, "Le mie leghe" (Luca, 21/11): one league at a time, chosen with the chips
 * when you are in more than one; podium and list as in the general standings.
 */
export function MyLeaguesStandings({ leagues: all, myTeamId }: { leagues: League[] | null; myTeamId: number | null }) {
  const blocks = useBlocks();
  const leagues = all ? all.map((l) => shownLeague(blocks, l)) : all;
  const [chosen, setChosen] = useState<number | null>(null);
  if (!leagues) {
    return (
      <View style={styles.center}>
        <Snowball />
      </View>
    );
  }
  if (leagues.length === 0) {
    return (
      <View style={styles.block}>
        <ThemedText>{myTeamId ? t.noLeagues : t.noLeaguesNoTeam}</ThemedText>
        <Button
          label={myTeamId ? t.goLeagues : strings.leagues.noTeamButton}
          variant="secondary"
          onPress={() => router.navigate(myTeamId ? '/leagues' : '/')}
        />
      </View>
    );
  }
  const league = leagues.find((l) => l.id === chosen) ?? leagues[0];
  return (
    <View style={styles.block}>
      {leagues.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {leagues.map((l) => (
            <Chip key={l.id} label={l.name} selected={l.id === league.id} onPress={() => setChosen(l.id)} />
          ))}
        </ScrollView>
      )}
      <LeagueTable key={league.id} league={league} myTeamId={myTeamId} showName={leagues.length === 1} />
    </View>
  );
}

function LeagueTable({ league, myTeamId, showName }: { league: League; myTeamId: number | null; showName: boolean }) {
  const load = useCallback(() => loadLeague(league.id), [league.id]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  if (error) {
    return (
      <View style={styles.block}>
        <ThemedText>{t.loadError}</ThemedText>
        <Button label={strings.athletes.retry} variant="secondary" onPress={reload} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.center}>
        <Snowball />
      </View>
    );
  }
  const rows = data.standings;
  // Nobody has points yet: the teams only, no "1st" for everybody (Luca, 23/11).
  const started = rows.some((r) => r.points !== 0);
  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <LeaguePhoto url={league.foto_url} name={league.name} size={40} />
        <View style={styles.flex}>
          {/* With more leagues the chip above already says which one. */}
          {showName && (
            <ThemedText type="smallBold" numberOfLines={1}>
              {league.name}
            </ThemedText>
          )}
          <ThemedText type="footnote" themeColor="textSecondary">
            {strings.leagues.position(started ? (league.my_rank ?? null) : null, league.members)}
          </ThemedText>
        </View>
        <ThemedText
          type="small"
          themeColor="accent"
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/league', params: { id: String(league.id) } })}>
          {t.openLeague}
        </ThemedText>
      </View>
      {rows.length === 0 ? (
        <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />
      ) : !started ? (
        <>
          {/* The snowcat of the empty standings (Luca, 23/11): the tracks come with the first points. */}
          <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />
          <StandingsList rows={rows} myTeamId={myTeamId} plain />
        </>
      ) : (
        <>
          <Podium rows={rows} myTeamId={myTeamId} />
          {rows.length > 3 && <StandingsList rows={rows.slice(3)} myTeamId={myTeamId} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
  },
  center: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  chips: {
    gap: Spacing.one,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});

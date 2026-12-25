import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { shownLeague, useBlocks } from '@/features/block/blocks';
import { LeaguePhoto } from '@/features/league-photo/league-photo';
import { loadMyLeagues, type League } from '@/features/leagues/api';
import { takePendingInvite } from '@/features/leagues/pending-invite';
import { ChairliftScene, EmptyState, StartGateScene } from '@/features/empty/empty-states';
import { useTeam } from '@/features/team/team-context';
import { usePullRefresh } from '@/components/pull-refresh';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';

const t = strings.leagues;

export default function LeaguesScreen() {
  const { session } = useAuth();
  const { state } = useTeam();

  if (!session) {
    return (
      <Message text={t.loginNeeded}>
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Message>
    );
  }
  if (!state) return <Message />;
  if (!state.team) return <NoTeam />;
  return <MyLeagues />;
}

/** Which "no team yet" page to show while Luca chooses (21/11): 'gate' (illustrated) or 'card' (text). */
const NO_TEAM_STYLE: 'gate' | 'card' = 'gate';

/** Leagues without a team yet: a clear page with the way to make the team. */
function NoTeam() {
  const theme = useTheme();
  const goTeam = () => router.navigate('/');
  if (NO_TEAM_STYLE === 'gate') {
    return (
      <Screen title={strings.tabs.leagues} scrollEnabled={false}>
        <EmptyState scene={<StartGateScene fit />} title={t.noTeamTitle} text={t.noTeamText}>
          <Button label={t.noTeamButton} onPress={goTeam} />
        </EmptyState>
      </Screen>
    );
  }
  return (
    <Screen title={strings.tabs.leagues} contentContainerStyle={styles.noTeamPage}>
      <Card style={styles.noTeamCard}>
        <View style={[styles.noTeamIcon, { backgroundColor: theme.backgroundSelected }]}>
          <Ionicons name="people" size={34} color="#FFFFFF" />
        </View>
        <ThemedText type="subtitle" style={styles.center}>
          {t.noTeamTitleText}
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {t.noTeamText}
        </ThemedText>
        <View style={styles.noTeamButton}>
          <Button label={t.noTeamButton} onPress={goTeam} />
        </View>
      </Card>
    </Screen>
  );
}

const openLeague = (league: League) => router.push({ pathname: '/league', params: { id: String(league.id) } });

function MyLeagues() {
  const { data: raw, error, reload } = useAsync(loadMyLeagues, { refreshOnFocus: true });
  const blocks = useBlocks();
  const data = raw ? raw.map((l) => shownLeague(blocks, l)) : raw;
  const refresh = usePullRefresh(reload);
  // "Crea una lega" and "Ho un codice" open their own page (Luca, 22/11): this one stays still.
  const openForm = (mode: 'create' | 'join') => router.push({ pathname: '/league-form', params: { mode } });

  // An invite link opened before the team existed: back to the invite, which asks to confirm
  // with the account in use (Luca, 24/11).
  useEffect(() => {
    let active = true;
    void takePendingInvite().then((code) => active && code && router.push({ pathname: '/join', params: { code } }));
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const buttons = (
    <View style={styles.buttons}>
      <View style={styles.flex}>
        <Button label={t.create} onPress={() => openForm('create')} />
      </View>
      <View style={styles.flex}>
        {/* Same colour as "Crea una lega" (P17, 23/11). */}
        <Button label={t.joinShort} onPress={() => openForm('join')} />
      </View>
    </View>
  );

  const empty = data.length === 0;
  return (
    // Without leagues the page does not scroll: the chairlift, the text and the two buttons fit.
    <Screen title={strings.tabs.leagues} refreshControl={empty ? undefined : refresh} scrollEnabled={!empty}>
      {/* Only your leagues here: Super Lega and the general standings are in the
          Standings tab (Luca, 21/11). */}
      {empty ? (
        <EmptyState scene={<ChairliftScene fit />} title={strings.empty.noLeaguesTitle} text={strings.empty.noLeaguesText}>
          {buttons}
        </EmptyState>
      ) : (
        <ThemedText type="smallBold">{t.title}</ThemedText>
      )}
      {data.map((league, index) => (
        <Appear key={league.id} index={index}>
        <Card onPress={() => openLeague(league)} style={styles.leagueRow}>
          <LeaguePhoto url={league.foto_url} name={league.name} size={48} />
          <View style={styles.flex}>
            <View style={styles.line}>
              <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
                {league.name}
              </ThemedText>
              <ThemedText type="smallBold">{t.position(league.my_rank ?? null, league.members)}</ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {t.code}: {league.invite_code}
              {league.closed ? ` · ${t.closed}` : ''}
            </ThemedText>
          </View>
        </Card>
        </Appear>
      ))}
      {!empty && buttons}
    </Screen>
  );
}

const styles = StyleSheet.create({
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  leagueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  noTeamPage: {
    paddingTop: Spacing.five,
  },
  noTeamCard: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.five,
    paddingHorizontal: Spacing.four,
  },
  noTeamIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noTeamButton: {
    alignSelf: 'stretch',
  },
  center: {
    textAlign: 'center',
  },
  buttons: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    gap: Spacing.two,
  },
});

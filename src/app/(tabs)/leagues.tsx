import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { createLeague, joinLeague, leagueErrorText, loadMyLeagues, type League } from '@/features/leagues/api';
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
      <Screen title={strings.tabs.leagues}>
        <EmptyState scene={<StartGateScene />} title={t.noTeamTitle} text={t.noTeamText}>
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
  const theme = useTheme();
  const { data, error, reload } = useAsync(loadMyLeagues, { refreshOnFocus: true });
  const refresh = usePullRefresh(reload);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Two buttons open one form at a time, instead of two open forms (UX 18/11).
  const [form, setForm] = useState<'create' | 'join' | null>(null);
  const nameField = useRef<React.ComponentRef<typeof TextInput>>(null);
  const openForm = (which: 'create' | 'join') => {
    setForm(which);
    setMessage(null);
    if (which === 'create') setTimeout(() => nameField.current?.focus(), 50);
  };

  // An invite link opened before the team existed: join that league now.
  useEffect(() => {
    let active = true;
    takePendingInvite().then((pending) => {
      if (!pending || !active) return;
      joinLeague(pending)
        .then((league) => active && openLeague(league))
        .catch((e) => active && setMessage(leagueErrorText(e)));
    });
    return () => {
      active = false;
    };
  }, []);

  async function run(what: 'create' | 'join', action: () => Promise<League>) {
    setBusy(what);
    setMessage(null);
    try {
      const league = await action();
      setName('');
      setCode('');
      await reload();
      openLeague(league);
    } catch (e) {
      setMessage(leagueErrorText(e));
    } finally {
      setBusy(null);
    }
  }

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  return (
    <Screen title={strings.tabs.leagues} keyboardShouldPersistTaps="handled" refreshControl={refresh}>
      {/* The general standings are in the Standings tab (no copy here, UX 18/11). */}
      <Card onPress={() => router.push('/super-league')}>
        <View style={styles.linkRow}>
          <Ionicons name="ribbon" size={22} color={theme.accent} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{strings.menu.superLeague}</ThemedText>
            <ThemedText type="footnote" themeColor="textSecondary">
              {strings.menu.superLeagueText}
            </ThemedText>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
        </View>
      </Card>
      <ThemedText type="smallBold">{t.title}</ThemedText>
      {data.length === 0 && (
        <EmptyState scene={<ChairliftScene />} title={strings.empty.noLeaguesTitle} text={strings.empty.noLeaguesText}>
          <Button label={strings.empty.noLeaguesButton} onPress={() => openForm('create')} />
        </EmptyState>
      )}
      {data.map((league, index) => (
        <Appear key={league.id} index={index}>
        <Card onPress={() => openLeague(league)}>
          <View style={styles.line}>
            <ThemedText type="smallBold" style={styles.flex} numberOfLines={1}>
              {league.name}
            </ThemedText>
            <ThemedText type="smallBold">{t.position(league.my_rank ?? null, league.members)}</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t.code}: {league.invite_code} · {t.startRound(league.start_round_number)}
            {league.closed ? ` · ${t.closed}` : ''}
          </ThemedText>
        </Card>
        </Appear>
      ))}
      {message && <ThemedText style={{ color: theme.danger }}>{message}</ThemedText>}

      <View style={styles.buttons}>
        <View style={styles.flex}>
          <Button label={t.create} variant={form === 'create' ? 'primary' : 'secondary'} onPress={() => openForm('create')} />
        </View>
        <View style={styles.flex}>
          <Button label={t.joinShort} variant={form === 'join' ? 'primary' : 'secondary'} onPress={() => openForm('join')} />
        </View>
      </View>

      {form === 'join' && (
      <Card outlined style={styles.form}>
        <ThemedText type="smallBold">{t.join}</ThemedText>
        <TextField
          value={code}
          onChangeText={setCode}
          placeholder={t.codePlaceholder}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={10}
        />
        <Button
          label={t.joinButton}
          onPress={() => run('join', () => joinLeague(code))}
          loading={busy === 'join'}
          disabled={code.trim().length < 6}
        />
      </Card>
      )}

      {form === 'create' && (
      <Card outlined style={styles.form}>
        <ThemedText type="smallBold">{t.create}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.createHint}
        </ThemedText>
        <TextField ref={nameField} value={name} onChangeText={setName} placeholder={t.namePlaceholder} maxLength={40} />
        <Button
          label={t.createButton}
          onPress={() => run('create', () => createLeague(name))}
          loading={busy === 'create'}
          disabled={name.trim().length < 2}
        />
      </Card>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        {t.max}
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  linkRow: {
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
  form: {
    gap: Spacing.two,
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
    gap: Spacing.two,
  },
});

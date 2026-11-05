import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { AthleteRow } from '@/features/athletes/athlete-list';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useAthletes } from '@/features/athletes/use-athletes';
import {
  countTransfers,
  lineupProblems,
  PER_GENDER,
  summarizeLineup,
  tooManyTransfers,
} from '@/features/team/rules';
import { hasPendingInvite } from '@/features/leagues/pending-invite';
import { CompetitionCard } from '@/features/standings/competition-card';
import { useTeam } from '@/features/team/team-context';
import { BudgetBar } from '@/features/team/team-summary';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { formatDateTime, formatDay, timeLeft } from '@/lib/format';

export default function TeamScreen() {
  const { session } = useAuth();
  const { state, status, reload } = useTeam();

  if (!session) {
    return (
      <Centered>
        <ThemedText>{strings.team.loginNeeded}</ThemedText>
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Centered>
    );
  }
  if (status === 'error') {
    return (
      <Centered>
        <ThemedText>{strings.team.loadError}</ThemedText>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Centered>
    );
  }
  if (!state) {
    return (
      <Centered>
        <ActivityIndicator />
      </Centered>
    );
  }
  return state.team ? <TeamEditor key={state.team.id} /> : <CreateTeam />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <ThemedView style={styles.container}>
      <View style={styles.narrow}>{children}</View>
    </ThemedView>
  );
}

function CreateTeam() {
  const theme = useTheme();
  const { createTeam, saving, error } = useTeam();
  const [name, setName] = useState('');
  return (
    <Centered>
      <ThemedText>{strings.team.create.intro}</ThemedText>
      <ThemedText type="small" themeColor="accent" onPress={() => router.push('/rules')}>
        {strings.team.create.rules}
      </ThemedText>
      <ThemedText type="smallBold">{strings.team.create.nameLabel}</ThemedText>
      <TextInput
        value={name}
        onChangeText={setName}
        onSubmitEditing={() => createTeam(name)}
        placeholder={strings.team.create.namePlaceholder}
        placeholderTextColor={theme.textSecondary}
        maxLength={30}
        style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
      />
      <Button
        label={strings.team.create.button}
        onPress={() => createTeam(name)}
        loading={saving}
        disabled={name.trim().length < 2}
      />
      {error && <ThemedText style={{ color: theme.danger }}>{strings.team.errors[error]}</ThemedText>}
    </Centered>
  );
}

function TeamEditor() {
  const theme = useTheme();
  // Just created the team after opening an invite link: go and join the league.
  useEffect(() => {
    hasPendingInvite().then((pending) => pending && router.push('/leagues'));
  }, []);
  const team = useTeam();
  const { state, draft } = team;
  const { athletes } = useAthletes();

  const byId = useMemo(() => new Map(athletes.map((a) => [a.id, a])), [athletes]);
  const lineup = draft.athleteIds.map((id) => byId.get(id)).filter((a): a is ListedAthlete => a !== undefined);
  const men = lineup.filter((a) => a.gender === 'M');
  const women = lineup.filter((a) => a.gender === 'F');
  const summary = summarizeLineup(lineup);
  const problems = lineupProblems(lineup, draft.captainId, draft.viceId);

  if (!state?.team) return null;
  const round = state.round;
  const editable = state.editable === true;
  const firstRound = state.previous_lineup === null || state.previous_lineup === undefined;
  const used = countTransfers(state.previous_lineup ?? null, draft.athleteIds);
  const overTransfers = tooManyTransfers(state.free_transfers ?? null, used, draft.useJoker);
  const jokerAvailable = !firstRound && (!state.team.joker_used || state.joker_this_round);

  async function save() {
    await team.save();
  }

  const athleteRow = (a: ListedAthlete) => (
    <AthleteRow
      key={a.id}
      athlete={a}
      trailing={
        <View style={styles.controls}>
          <Chip label={strings.team.captain} selected={draft.captainId === a.id} onPress={() => editable && team.setCaptain(a.id)} />
          <Chip label={strings.team.vice} selected={draft.viceId === a.id} onPress={() => editable && team.setVice(a.id)} />
          {editable && <Chip label={strings.team.remove} selected={false} onPress={() => team.remove(a.id)} />}
        </View>
      }
    />
  );

  const emptySlots = (gender: 'M' | 'F', count: number) =>
    Array.from({ length: Math.max(0, PER_GENDER - count) }, (_, i) => (
      <Pressable
        key={`${gender}-${i}`}
        disabled={!editable}
        onPress={() => router.push('/pick')}
        style={[styles.slot, { borderColor: theme.backgroundSelected }]}>
        <ThemedText type="small" themeColor="textSecondary">
          + {strings.team.emptySlot(gender)}
        </ThemedText>
      </Pressable>
    ));

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <CompetitionCard teamId={state.team.id} />
        <ThemedText type="subtitle">{state.team.name}</ThemedText>
        <ThemedText type="small" themeColor="accent" onPress={() => router.push('/points')}>
          {strings.competition.points}
        </ThemedText>

        {round ? (
          <View style={styles.block}>
            <ThemedText type="smallBold">
              {strings.team.round(round.number, formatDay(round.start_date), formatDay(round.end_date))}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {editable
                ? strings.team.locksAt(formatDateTime(round.lock_at))
                : strings.team.lockedUntil(state.unlock_at ? formatDateTime(state.unlock_at) : '')}
            </ThemedText>
            {editable && <Countdown until={round.lock_at} />}
            <ThemedText type="small" themeColor="accent" onPress={() => router.push('/races')}>
              {strings.calendar.link}
            </ThemedText>
          </View>
        ) : (
          <>
            <ThemedText>{strings.team.seasonOver}</ThemedText>
            <ThemedText type="small" themeColor="accent" onPress={() => router.push('/races')}>
              {strings.calendar.link}
            </ThemedText>
          </>
        )}

        <View style={[styles.budget, { backgroundColor: theme.backgroundElement }]}>
          <BudgetBar lineup={lineup} />
          <ThemedText type="small" themeColor="textSecondary">
            {strings.team.men(summary.men)} · {strings.team.women(summary.women)}
          </ThemedText>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {firstRound ? strings.team.firstRound : strings.team.transfers(state.free_transfers ?? 0, used)}
        </ThemedText>
        {overTransfers && <ThemedText style={{ color: theme.danger }}>{strings.team.noFreeTransfers}</ThemedText>}
        {editable && !firstRound && (
          <View style={styles.jokerRow}>
            <Chip
              label={draft.useJoker ? '✓' : ' '}
              selected={draft.useJoker}
              onPress={() => jokerAvailable && team.setUseJoker(!draft.useJoker)}
            />
            <ThemedText type="small" style={styles.flex}>
              {jokerAvailable ? strings.team.joker : strings.team.jokerUsed}
            </ThemedText>
          </View>
        )}

        <ThemedText type="small" themeColor="textSecondary">
          {strings.team.captainHint}
        </ThemedText>
        <View>
          {men.map(athleteRow)}
          {emptySlots('M', men.length)}
          {women.map(athleteRow)}
          {emptySlots('F', women.length)}
        </View>

        {editable && (
          <View style={styles.block}>
            {lineup.length < 6 && <Button label={strings.team.addAthlete} variant="secondary" onPress={() => router.push('/pick')} />}
            {team.dirty && problems.map((p) => (
              <ThemedText key={p} type="small" style={{ color: theme.danger }}>
                {strings.team.problems[p]}
              </ThemedText>
            ))}
            {team.error && <ThemedText style={{ color: theme.danger }}>{strings.team.errors[team.error]}</ThemedText>}
            {team.dirty ? (
              <Button
                label={strings.team.save}
                onPress={save}
                loading={team.saving}
                disabled={problems.length > 0 || overTransfers}
              />
            ) : (
              // Nothing changed since the last save: say so instead of a greyed-out button.
              <View style={[styles.savedBox, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold">{strings.team.savedState}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {strings.team.savedHint}
                </ThemedText>
              </View>
            )}
            {team.dirty && <Button label={strings.team.undo} variant="secondary" onPress={team.reset} />}
          </View>
        )}
      </ScrollView>
    </ThemedView>
  );
}

/** "Mancano 2 giorni e 5 ore al blocco", updated every 30 seconds. */
function Countdown({ until }: { until: string }) {
  const theme = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const left = timeLeft(until, now);
  if (!left) return null;
  const soon = Date.parse(until) - now < 86_400_000;
  return (
    <ThemedText type="smallBold" style={soon ? { color: theme.danger } : undefined}>
      {strings.team.timeLeft(left)}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
  narrow: {
    width: '100%',
    maxWidth: 420,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  block: {
    gap: Spacing.two,
  },
  input: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  budget: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  controls: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  slot: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: Spacing.three,
    marginVertical: Spacing.one,
  },
  savedBox: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
    alignItems: 'center',
  },
  jokerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
});

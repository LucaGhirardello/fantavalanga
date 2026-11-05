import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useAthletes } from '@/features/athletes/use-athletes';
import {
  BUDGET,
  countTransfers,
  lineupProblems,
  PER_GENDER,
  summarizeLineup,
  tooManyTransfers,
} from '@/features/team/rules';
import { hasPendingInvite } from '@/features/leagues/pending-invite';
import { CompetitionCard } from '@/features/standings/competition-card';
import { useTeam } from '@/features/team/team-context';
import { AthleteSlot, CaptainRow, SlotGroup, StepBar } from '@/features/team/team-builder';
import { BudgetBar } from '@/features/team/team-summary';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { formatDateTime, formatDay, timeLeft } from '@/lib/format';

export default function TeamScreen() {
  const { session } = useAuth();
  const { state, status, reload } = useTeam();

  if (!session) {
    return (
      <ThemedView style={styles.fill}>
        <ScrollView contentContainerStyle={styles.content}>
          <CompetitionCard teamId={null} />
          <FirstTeamBox onPress={() => router.push('/login')} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {strings.team.loginNeeded}
          </ThemedText>
        </ScrollView>
      </ThemedView>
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
  const [open, setOpen] = useState(false);
  return (
    <ThemedView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <CompetitionCard teamId={null} />
        {open ? (
          <View style={[styles.firstTeam, styles.firstTeamOpen, { borderColor: theme.accent }]}>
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
              autoFocus
              style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
            />
            <Button
              label={strings.team.create.button}
              onPress={() => createTeam(name)}
              loading={saving}
              disabled={name.trim().length < 2}
            />
            {error && <ThemedText style={{ color: theme.danger }}>{strings.team.errors[error]}</ThemedText>}
          </View>
        ) : (
          <FirstTeamBox onPress={() => setOpen(true)} />
        )}
      </ScrollView>
    </ThemedView>
  );
}

/** Dashed box with a big "+": the starting point when there is no team yet. */
function FirstTeamBox({ onPress, label = strings.team.create.first }: { onPress: () => void; label?: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.firstTeam, { borderColor: theme.backgroundSelected }, pressed && styles.pressed]}>
      <View style={[styles.plus, { backgroundColor: theme.accent }]}>
        <Ionicons name="add" size={32} color={theme.onAccent} />
      </View>
      <ThemedText themeColor="textSecondary">{label}</ThemedText>
    </Pressable>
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
  const summary = summarizeLineup(lineup);
  const problems = lineupProblems(lineup, draft.captainId, draft.viceId);
  const complete = !problems.includes('incomplete') && !problems.includes('three_and_three') && !problems.includes('over_budget');
  const captainsOk = !problems.includes('captain_vice');

  // Step 1 athletes, 2 captain, 3 summary. A complete saved team opens on the summary.
  const [step, setStep] = useState<number | null>(null);
  const current = step ?? (complete && captainsOk ? 2 : complete ? 1 : 0);

  if (!state?.team) return null;
  const round = state.round;
  const editable = state.editable === true;
  const firstRound = state.previous_lineup === null || state.previous_lineup === undefined;
  const used = countTransfers(state.previous_lineup ?? null, draft.athleteIds);
  const overTransfers = tooManyTransfers(state.free_transfers ?? null, used, draft.useJoker);
  const jokerAvailable = !firstRound && (!state.team.joker_used || state.joker_this_round);
  const b = strings.team.builder;

  const slots = (gender: 'M' | 'F') => {
    const picked = lineup.filter((a) => a.gender === gender);
    return Array.from({ length: PER_GENDER }, (_, i) => picked[i] ?? null).map((athlete, i) => (
      <View key={athlete?.id ?? `${gender}${i}`}>
        {i > 0 && <View style={[styles.separator, { backgroundColor: theme.backgroundSelected }]} />}
        <AthleteSlot
          athlete={athlete}
          gender={gender}
          editable={editable}
          onSelect={() => router.push({ pathname: '/pick', params: { gender } })}
          onRemove={team.remove}
          badge={athlete ? (draft.captainId === athlete.id ? b.captainBadge : draft.viceId === athlete.id ? b.viceBadge : null) : null}
        />
      </View>
    ));
  };

  const nextEnabled = current === 0 ? complete : current === 1 ? captainsOk : false;

  return (
    <ThemedView style={styles.fill}>
      <ScrollView contentContainerStyle={styles.content}>
        <CompetitionCard teamId={state.team.id} />

        <View style={styles.titleRow}>
          <View style={styles.flex}>
            <ThemedText type="subtitle" numberOfLines={1}>
              {state.team.name}
            </ThemedText>
            <ThemedText type="small" themeColor="accent" onPress={() => router.push('/points')}>
              {strings.competition.points}
            </ThemedText>
          </View>
        </View>

        {round ? (
          <View style={[styles.roundBox, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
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

        {!editable && <ThemedText type="small" themeColor="textSecondary">{b.locked}</ThemedText>}

        {/* Step title with the credits left, like a scoreboard. */}
        <View style={styles.stepHead}>
          <ThemedText type="smallBold" style={styles.flex}>
            {current === 0 ? b.athletesTitle : current === 1 ? b.captainTitle : b.summaryTitle}
          </ThemedText>
          <View style={styles.credits}>
            <ThemedText type="subtitle" style={[styles.creditsValue, { color: summary.remaining < 0 ? theme.danger : theme.highlight }]}>
              {summary.remaining}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {strings.athletes.credits} {b.left}
            </ThemedText>
          </View>
        </View>

        {current === 0 && (
          <>
            <BudgetBar lineup={lineup} barOnly />
            <SlotGroup title={b.men} count={`${summary.men}/${PER_GENDER}`}>
              {slots('M')}
            </SlotGroup>
            <SlotGroup title={b.women} count={`${summary.women}/${PER_GENDER}`}>
              {slots('F')}
            </SlotGroup>
            {!complete && lineup.length === 6 && problems.map((p) => (
              <ThemedText key={p} type="small" style={{ color: theme.danger }}>
                {strings.team.problems[p]}
              </ThemedText>
            ))}
            {!complete && lineup.length < 6 && (
              <ThemedText type="small" themeColor="textSecondary">
                {b.needAthletes}
              </ThemedText>
            )}
          </>
        )}

        {current === 1 && (
          <>
            <ThemedText type="small" themeColor="textSecondary">
              {b.captainText}
            </ThemedText>
            <SlotGroup title={strings.team.title} count="">
              {lineup.map((a, i) => (
                <View key={a.id}>
                  {i > 0 && <View style={[styles.separator, { backgroundColor: theme.backgroundSelected }]} />}
                  <CaptainRow
                    athlete={a}
                    captain={draft.captainId === a.id}
                    vice={draft.viceId === a.id}
                    editable={editable}
                    onCaptain={() => team.setCaptain(a.id)}
                    onVice={() => team.setVice(a.id)}
                  />
                </View>
              ))}
            </SlotGroup>
            {!captainsOk && (
              <ThemedText type="small" themeColor="textSecondary">
                {b.needCaptain}
              </ThemedText>
            )}
          </>
        )}

        {current === 2 && (
          <>
            <SlotGroup title={strings.team.title} count={`${summary.spent}/${BUDGET} ${strings.athletes.credits}`}>
              {[...lineup.filter((a) => a.gender === 'M'), ...lineup.filter((a) => a.gender === 'F')].map((a, i) => (
                <View key={a.id}>
                  {i > 0 && <View style={[styles.separator, { backgroundColor: theme.backgroundSelected }]} />}
                  <AthleteSlot
                    athlete={a}
                    gender={a.gender as 'M' | 'F'}
                    editable={false}
                    onSelect={() => {}}
                    onRemove={() => {}}
                    badge={draft.captainId === a.id ? b.captainBadge : draft.viceId === a.id ? b.viceBadge : null}
                  />
                </View>
              ))}
            </SlotGroup>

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

            {editable && (
              <View style={styles.block}>
                {team.dirty && problems.map((p) => (
                  <ThemedText key={p} type="small" style={{ color: theme.danger }}>
                    {strings.team.problems[p]}
                  </ThemedText>
                ))}
                {team.error && <ThemedText style={{ color: theme.danger }}>{strings.team.errors[team.error]}</ThemedText>}
                {team.dirty ? (
                  <Button
                    label={strings.team.save}
                    onPress={() => void team.save()}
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
          </>
        )}
      </ScrollView>
      <StepBar
        step={current}
        steps={3}
        onBack={() => setStep(Math.max(0, current - 1))}
        onNext={() => setStep(Math.min(2, current + 1))}
        nextEnabled={nextEnabled}
      />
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
  fill: {
    flex: 1,
  },
  firstTeam: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 20,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  firstTeamOpen: {
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    borderStyle: 'solid',
    minHeight: 0,
  },
  plus: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  centerText: {
    textAlign: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  roundBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  stepHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  credits: {
    alignItems: 'flex-end',
  },
  creditsValue: {
    fontSize: 28,
    lineHeight: 32,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.three,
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

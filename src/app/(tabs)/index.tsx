import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Screen } from '@/components/screen';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { AthletePicker } from '@/features/athletes/athlete-list';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useSeasonStats } from '@/features/athletes/stats';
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
import { useNameCheck } from '@/features/team/name-check';
import { MakeTeamBox } from '@/features/team/make-team-box';
import { useTeam } from '@/features/team/team-context';
import { makeTeam, type TeamStyle } from '@/features/team/make-team';
import { BudgetSlope, SkierSlots } from '@/features/team/team-slots';
import { PresetTeams } from '@/features/team/preset-teams';
import { AthleteSlot, CaptainRow, SlotGroup, StepBar } from '@/features/team/team-builder';
import { useToday } from '@/features/today/today-card';
import { TeamHome } from '@/features/team/team-home';
import { useTheme } from '@/hooks/use-theme';
import { errorHaptic, successHaptic } from '@/lib/haptics';
import { useAuth } from '@/lib/auth';

/** Steps of the team editor: women, men, captain, summary. */
const SUMMARY = 3;

export default function TeamScreen() {
  const { session } = useAuth();
  const { state, status, reload } = useTeam();

  if (!session) {
    return (
      <Screen title={strings.tabs.team}>
        <CompetitionCard teamId={null} />
        <FirstTeamBox onPress={() => router.push('/login')} />
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {strings.team.loginNeeded}
        </ThemedText>
      </Screen>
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
        <View style={styles.centerItems}>
          <Snowball />
        </View>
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
  // Unique names (21/11/2026): "Nome già preso" while typing, with free names to tap.
  const [recheck, setRecheck] = useState(0);
  const check = useNameCheck(name, recheck);
  const refused = error === 'name_taken';
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- ask again when the server refused the name
    if (refused) setRecheck((n) => n + 1);
  }, [refused]);
  const taken = check.taken && !check.checking;
  // A server message is about the name sent: it goes away once the name changes.
  const [sent, setSent] = useState('');
  const create = () => {
    if (taken || name.trim().length < 2) return;
    setSent(name);
    createTeam(name);
  };
  return (
    <Screen title={strings.tabs.team} keyboardShouldPersistTaps="handled">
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
              onSubmitEditing={create}
              placeholder={strings.team.create.namePlaceholder}
              placeholderTextColor={theme.textSecondary}
              maxLength={30}
              autoFocus
              accessibilityLabel={strings.team.create.nameLabel}
              style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }, taken && { borderWidth: 1.5, borderColor: theme.danger }]}
            />
            {taken && (
              <View style={styles.taken} accessibilityLiveRegion="polite">
                <ThemedText type="smallBold" style={{ color: theme.danger }}>
                  {strings.team.create.taken}
                </ThemedText>
                {check.suggestions.length > 0 && (
                  <>
                    <ThemedText type="small" themeColor="textSecondary">
                      {strings.team.create.tryThese}
                    </ThemedText>
                    <View style={styles.suggestions}>
                      {check.suggestions.map((s) => (
                        <Chip key={s} label={s} selected={false} onPress={() => setName(s)} />
                      ))}
                    </View>
                  </>
                )}
              </View>
            )}
            <Button
              label={strings.team.create.button}
              onPress={create}
              loading={saving}
              disabled={name.trim().length < 2 || taken}
            />
            {error && sent === name && !taken && <ThemedText style={{ color: theme.danger }}>{strings.team.errors[error]}</ThemedText>}
          </View>
        ) : (
          <FirstTeamBox onPress={() => setOpen(true)} />
        )}
    </Screen>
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
  const { stats } = useSeasonStats();
  const reduceMotion = useReducedMotion();
  const today = useToday(state?.team?.first_round_number ?? null);

  const byId = useMemo(() => new Map(athletes.map((a) => [a.id, a])), [athletes]);
  // Keep the order in which athletes were picked, so slots fill left to right.
  const lineup = draft.athleteIds.map((id) => byId.get(id)).filter((a): a is ListedAthlete => a !== undefined);
  const problems = lineupProblems(lineup, draft.captainId);
  const complete = !problems.includes('incomplete') && !problems.includes('three_and_three') && !problems.includes('over_budget');
  const captainsOk = !problems.includes('captain');

  // Steps: 0 women, 1 men (each page: its three skiers, then the athletes; Luca, 16/11),
  // 2 captain, 3 summary. A complete saved team opens on the summary.
  const [step, setStep] = useState<number | null>(null);
  const current = step ?? (complete && captainsOk && !team.dirty ? SUMMARY : 0);
  const insets = useSafeAreaInsets();

  // Saved by itself (Luca, 18/11): no "unsaved changes" and no Save button. A valid
  // lineup (3 + 3, budget, captain, the change allowed) is saved a moment after the
  // last tap; a lineup the server refused is not sent again until it changes.
  const draftKey = `${[...draft.athleteIds].sort((x, y) => x - y).join(',')}|${draft.captainId}`;
  const failed = useRef<string | null>(null);
  const transfersNow = countTransfers(state?.previous_lineup ?? null, draft.athleteIds);
  const canSave =
    state?.editable === true && team.dirty && problems.length === 0 && !tooManyTransfers(state?.free_transfers ?? null, transfersNow);
  const firstSave = state?.team?.first_round_number === null;
  const saveNow = team.save;
  // A short "✓ Salvato" by the top of every page after an automatic save (UX 18/11).
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(id);
  }, [justSaved]);
  useEffect(() => {
    if (!canSave || failed.current === draftKey) return;
    const id = setTimeout(() => {
      void saveNow().then((ok) => {
        if (!ok) {
          failed.current = draftKey;
          errorHaptic();
          return;
        }
        successHaptic();
        // The very first team: its presentation at sunset (A7), as after the old Save button.
        if (firstSave) router.push('/presentation');
        else setJustSaved(true);
      });
    }, 700);
    return () => clearTimeout(id);
  }, [canSave, draftKey, saveNow, firstSave]);

  // Opened from the "you still have your change" notification (/?cambia=1): straight
  // into the editor while the round is open, then the address is cleaned up.
  const { cambia } = useLocalSearchParams<{ cambia?: string }>();
  const editableNow = state?.editable === true;
  useEffect(() => {
    if (!cambia || state === null || state === undefined) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off jump requested by the link
    if (editableNow) setStep(0);
    router.setParams({ cambia: undefined });
  }, [cambia, editableNow, state]);

  // "Fammi una squadra" (A5): the slots spin like reels and stop one after the other.
  const [spinning, setSpinning] = useState<boolean[] | undefined>(undefined);
  const [styleOpen, setStyleOpen] = useState(false);
  // The style used for the random women: the men page then draws the men in the same style.
  const [randomStyle, setRandomStyle] = useState<TeamStyle | null>(null);
  const spin = (ids: number[]) => {
    setStyleOpen(false);
    if (reduceMotion) return team.setLineup(ids);
    setSpinning([true, true, true, true, true, true]);
    team.setLineup(ids);
    for (let i = 0; i < 6; i++) setTimeout(() => setSpinning((s) => s && s.map((v, j) => (j <= i ? false : v))), 500 + i * 260);
    setTimeout(() => setSpinning(undefined), 500 + 6 * 260);
  };
  // Random by page (Luca, 18/11): the women page draws the 3 women (keeping room in the
  // budget for the men, or fitting the men already chosen); the men page draws the 3 men
  // within what the women left.
  const ofGender = (g: string) => lineup.filter((a) => a.gender === g);
  const makeWomen = (style: TeamStyle) => {
    const men = ofGender('M');
    const made = makeTeam(athletes, style, stats, Math.random, 1500, men.length === PER_GENDER ? men : []);
    if (!made) return;
    setRandomStyle(style);
    spin([...made.filter((a) => a.gender === 'F').map((a) => a.id), ...men.map((a) => a.id)]);
  };
  const makeMen = (style: TeamStyle) => {
    const women = ofGender('F');
    const made = makeTeam(athletes, style, stats, Math.random, 1500, women);
    if (!made) return;
    spin([...women.map((a) => a.id), ...made.filter((a) => a.gender === 'M').map((a) => a.id)]);
  };
  const next = () => {
    setStyleOpen(false);
    // Women drawn at random and men still to choose: draw the men too, same style.
    if (current === 0 && editable && randomStyle && ofGender('M').length === 0) makeMen(randomStyle);
    setStep(Math.min(SUMMARY, current + 1));
  };

  if (!state?.team) return null;
  const round = state.round;
  const editable = state.editable === true;
  const firstRound = state.previous_lineup === null || state.previous_lineup === undefined;
  const used = countTransfers(state.previous_lineup ?? null, draft.athleteIds);
  const overTransfers = tooManyTransfers(state.free_transfers ?? null, used);
  // The team's first round has started (the open round is a later one, or the
  // season is over): only then there are points to look at.
  const first = state.team.first_round_number;
  const hasPlayed = first !== null && (round === null || round.number > first);
  // The last round already played: the one before the open round (null after the season: the latest).
  const lastPlayed = round ? round.number - 1 : null;
  // The saved lineup (not the draft being edited) is the one racing today.
  const savedLineup = (state.lineup ?? []).map((l) => byId.get(l.athlete_id)).filter((a): a is ListedAthlete => a !== undefined);
  const b = strings.team.builder;
  const summary = summarizeLineup(lineup);

  const women = lineup.filter((a) => a.gender === 'F').length;
  const nextEnabled = current === 0 ? women === PER_GENDER : current === 1 ? complete : current === 2 ? captainsOk : false;

  // A complete team saved and nothing being changed: the home of the team (H1, 16/11).
  if (current === SUMMARY && !team.dirty && complete && captainsOk) {
    return (
      <TeamHome
        state={state}
        lineup={savedLineup}
        photoUrl={team.photoUrl}
        today={today}
        hasPlayed={hasPlayed}
        lastPlayed={lastPlayed}
        onEdit={() => setStep(0)}
      />
    );
  }

  // Pages of the athletes (women, men): the instruction and the three skiers stay fixed at
  // the top and only the list scrolls (Luca, 18/11).
  const picking = current === 0 || current === 1;
  const showTopRow = (complete && captainsOk && !team.dirty) || justSaved || team.saving;
  // The large title at the same height as on the other tabs (under a 44-point bar); the
  // back link and the save status take the place of that bar when shown.
  const headTop = insets.top + Spacing.three + (showTopRow ? 0 : 44);
  const head = (
    <View style={styles.head}>
        {/* Back to the team (a full-height touch target, UX 18/11) and the save status. */}
        {showTopRow && (
          <View style={styles.topRow}>
            {complete && captainsOk && !team.dirty ? (
              <Pressable accessibilityRole="link" onPress={() => setStep(SUMMARY)} hitSlop={8} style={styles.backLink}>
                <ThemedText type="linkPrimary">{strings.home.back}</ThemedText>
              </Pressable>
            ) : (
              <View />
            )}
            {(team.saving || justSaved) && (
              <ThemedText type="footnote" themeColor="textSecondary" accessibilityLiveRegion="polite">
                {team.saving ? strings.team.autoSaving : strings.team.savedShort}
              </ThemedText>
            )}
          </View>
        )}
        {/* The tab's name, large, as on the other tabs (Luca, 21/11); the step below it. */}
        <ThemedText type="title" accessibilityRole="header">
          {strings.tabs.team}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {[b.womenTitle, b.menTitle, b.captainTitle, b.summaryTitle][current]}
        </ThemedText>
        {/* No lock ring here (Luca, 16/11): the lock time is in the rules and the Races tab. */}
        {!round && <ThemedText>{strings.team.seasonOver}</ThemedText>}
        {!editable && round && <ThemedText type="small" themeColor="textSecondary">{b.locked}</ThemedText>}
        {team.error && (
          <View style={[styles.errorBox, { borderColor: theme.danger }]} accessibilityLiveRegion="assertive">
            <ThemedText style={{ color: theme.danger }}>{strings.team.errors[team.error]}</ThemedText>
          </View>
        )}

        {picking && (
          <>
            <SkierSlots
              lineup={lineup}
              captainId={draft.captainId}
              editable={editable}
              onRemove={team.remove}
              spinning={spinning}
              only={current === 0 ? 'F' : 'M'}
            />
            {current === 1 && !complete && lineup.length === 6 &&
              problems
                .filter((p) => p !== 'captain')
                .map((p) => (
                  <ThemedText key={p} type="small" style={{ color: theme.danger }}>
                    {strings.team.problems[p]}
                  </ThemedText>
                ))}
          </>
        )}

    </View>
  );

  return (
    <Screen
      top={picking ? <View style={{ paddingTop: headTop }}>{head}</View> : undefined}
      contentContainerStyle={{ paddingTop: picking ? Spacing.two : headTop }}
      keyboardShouldPersistTaps="handled"
      footer={
        <View style={[styles.footer, { backgroundColor: theme.bar, borderTopColor: theme.barBorder }]}>
          <View style={styles.footerInner}>
            {/* One low band (Luca, 18/11): back, the budget slope, next. */}
            <StepBar
              step={current}
              steps={SUMMARY + 1}
              onBack={() => {
                setStyleOpen(false);
                setStep(Math.max(0, current - 1));
              }}
              onNext={next}
              nextEnabled={nextEnabled}
              center={<BudgetSlope lineup={lineup} compact />}
            />
          </View>
        </View>
      }>
      {!picking && head}
      {picking && (
        <AthletePicker
          key={current}
          gender={current === 0 ? 'F' : 'M'}
          lineup={lineup}
          editable={editable}
          onAdd={(a) => team.add(a.id)}
          onRemove={team.remove}
          extra={
            editable ? (
              // Under the filters (Luca, 21/11): first you choose; if you don't feel like it, "Fammi una squadra".
              <MakeTeamBox
                open={styleOpen}
                label={current === 0 ? strings.makeTeam.button : strings.makeTeam.menButton}
                onOpen={() => setStyleOpen(true)}
                onClose={() => setStyleOpen(false)}
                onStyle={(s) => (current === 0 ? makeWomen(s) : makeMen(s))}
                extra={current === 0 ? <PresetTeams onPick={(ids) => spin(ids)} /> : undefined}
              />
            ) : undefined
          }
        />
      )}

      {current === 2 && (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {b.captainText}
          </ThemedText>
          <SlotGroup title={strings.team.title} count="">
            {[...lineup.filter((a) => a.gender === 'F'), ...lineup.filter((a) => a.gender === 'M')].map((a, i) => (
              <View key={a.id}>
                {i > 0 && <View style={[styles.separator, { backgroundColor: theme.backgroundSelected }]} />}
                <CaptainRow athlete={a} captain={draft.captainId === a.id} editable={editable} onCaptain={() => team.setCaptain(a.id)} />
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

      {current === SUMMARY && (
        <>
          <SkierSlots lineup={lineup} captainId={draft.captainId} editable={false} onRemove={() => {}} />
          <SlotGroup title={strings.team.title} count={`${summary.spent}/${BUDGET} ${strings.athletes.credits}`}>
            {[...lineup.filter((a) => a.gender === 'F'), ...lineup.filter((a) => a.gender === 'M')].map((a, i) => (
              <View key={a.id}>
                {i > 0 && <View style={[styles.separator, { backgroundColor: theme.backgroundSelected }]} />}
                <AthleteSlot
                  athlete={a}
                  gender={a.gender as 'M' | 'F'}
                  editable={false}
                  onSelect={() => {}}
                  onRemove={() => {}}
                  badge={draft.captainId === a.id ? b.captainBadge : null}
                />
              </View>
            ))}
          </SlotGroup>

          <ThemedText type="small" themeColor="textSecondary">
            {firstRound ? strings.team.firstRound : strings.team.transfers(used)}
          </ThemedText>
          {overTransfers && <ThemedText style={{ color: theme.danger }}>{strings.team.noFreeTransfers}</ThemedText>}

          {editable && (
            <View style={styles.block}>
              {team.dirty &&
                problems.map((p) => (
                  <ThemedText key={p} type="small" style={{ color: theme.danger }}>
                    {strings.team.problems[p]}
                  </ThemedText>
                ))}
              {/* Saved by itself: say whether it is saved, or being saved. */}
              <View style={[styles.savedBox, { backgroundColor: theme.backgroundElement }]} accessibilityLiveRegion="polite">
                <ThemedText type="smallBold">{team.dirty ? (canSave ? strings.team.autoSaving : strings.team.notSavedYet) : strings.team.savedState}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {team.dirty ? (canSave ? strings.team.autoSavingHint : strings.team.notSavedHint) : strings.team.savedHint}
                </ThemedText>
              </View>
              {/* Back to the saved team when the changes cannot be saved (incomplete, over budget…). */}
              {team.dirty && !canSave && <Button label={strings.team.undo} variant="secondary" onPress={team.reset} />}
              {!team.dirty && lineup.length === 6 && (
                <Button label={strings.presentation.replay} variant="secondary" onPress={() => router.push('/presentation')} />
              )}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  storyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  storyRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  taken: {
    gap: Spacing.two,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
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
  centerItems: {
    alignItems: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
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
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.one,
    gap: Spacing.one,
  },
  unsaved: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.one + 2,
  },
  unsavedText: {
    color: '#FFFFFF',
    fontWeight: 600,
  },
  head: {
    gap: Spacing.two,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backLink: {
    minHeight: 44,
    justifyContent: 'center',
  },
  makeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  errorBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: Spacing.three,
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
  flex: {
    flex: 1,
  },
});

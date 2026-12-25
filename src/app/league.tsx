import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { QrCode } from '@/components/qr-code';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import {
  inviteLink,
  lastRoundNumber,
  loadRoundStarts,
  shortDate,
  leagueErrorText,
  leaveLeague,
  loadLeague,
  removeMember,
  updateLeague,
  type League,
} from '@/features/leagues/api';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { LeaguePhoto } from '@/features/league-photo/league-photo';
import { LeaguePartials } from '@/features/leagues/partials';
import { ReportLink } from '@/features/report/report-link';
import { StandingsList } from '@/features/standings/standings-list';
import { useTeam } from '@/features/team/team-context';
import { shownLeague, useBlocks } from '@/features/block/blocks';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { pickHaptic } from '@/lib/haptics';

const t = strings.leagues;

/** One league: invite, standings and, for its admin, the settings. */
export default function LeagueScreen() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { state } = useTeam();
  const load = useCallback(async () => ({ ...(await loadLeague(id)), lastRound: await lastRoundNumber(), starts: await loadRoundStarts() }), [id]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  const blocks = useBlocks();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [confirm, setConfirm] = useState<number | 'leave' | null>(null);

  if (error) {
    return (
      <Message text={leagueErrorText(new Error(error))}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  const { standings, lastRound } = data;
  // Created by a player you blocked (23/12/2026): neutral name and no photo.
  const league = shownLeague(blocks, data.league);
  // Nobody has points yet: the teams only, no "1st" for everybody (Luca, 23/11).
  const started = standings.some((r) => r.points !== 0);
  const myTeamId = state?.team?.id ?? null;

  async function run(action: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setConfirm(null);
      if (after) after();
      else {
        await reload();
        setMessage({ text: t.saved, error: false });
      }
    } catch (e) {
      setMessage({ text: leagueErrorText(e), error: true });
    } finally {
      setBusy(false);
    }
  }

  const invite = t.inviteMessage(league.name, league.invite_code, inviteLink(league.invite_code));

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: league.name }} />
      {/* The league's photo (09/12/2026): its admin taps it to change it. */}
      <View style={styles.hero}>
        <Pressable
          accessibilityRole={league.is_owner ? 'button' : 'image'}
          accessibilityLabel={league.is_owner ? (league.foto_url ? strings.leaguePhoto.change : strings.leaguePhoto.add) : league.name}
          disabled={!league.is_owner}
          onPress={() => router.push({ pathname: '/league-photo', params: { id: String(league.id) } })}
          style={({ pressed }) => pressed && styles.pressed}>
          <LeaguePhoto url={league.foto_url} name={league.name} size={88} />
          {league.is_owner && (
            <View style={styles.editBadge}>
              <Ionicons name="camera" size={15} color="#0A63E0" />
            </View>
          )}
        </Pressable>
        <ThemedText type="subtitle" style={styles.heroName} numberOfLines={2}>
          {league.name}
        </ThemedText>
        {league.is_owner && (
          <ThemedText
            type="small"
            themeColor="accent"
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/league-photo', params: { id: String(league.id) } })}>
            {league.foto_url ? strings.leaguePhoto.change : strings.leaguePhoto.add}
          </ThemedText>
        )}
      </View>
      <Card style={styles.block}>
        <ThemedText type="small" themeColor="textSecondary">
          {t.code}
        </ThemedText>
        <ThemedText type="subtitle" selectable>
          {league.invite_code}
        </ThemedText>
        {league.closed ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t.closed}
          </ThemedText>
        ) : (
          <View style={styles.wrap}>
            <Chip
              label={t.shareWhatsApp}
              selected
              onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(invite)}`)}
            />
            <Chip label={t.share} selected={false} onPress={() => Share.share({ message: invite }).catch(() => {})} />
          </View>
        )}
        {!league.closed && (
          <View style={styles.qr}>
            <QrCode value={inviteLink(league.invite_code)} size={168} label={t.qrLabel(league.name)} />
            <ThemedText type="footnote" themeColor="textSecondary" style={styles.qrText}>
              {t.qrHint}
            </ThemedText>
          </View>
        )}
      </Card>

      {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}

      {/* X1 (27/11): only for the leagues with the switch on, between the runs. */}
      <LeaguePartials leagueId={league.id} myTeamId={myTeamId} />

      <View style={styles.section}>
        <ThemedText type="smallBold">{t.standings}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.startRound(shortDate(data.starts.get(league.start_round_number)))}
        </ThemedText>
        {/* No visible "Togli" any more (Luca, 23/11): the league admin holds a team down,
            then "Rimuovi dalla lega" appears on its row. */}
        {league.is_owner && standings.length > 1 && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.removeHint}
          </ThemedText>
        )}
        {/* The snowcat of the empty standings (Luca, 23/11): the tracks come with the first points. */}
        {!started && <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />}
        <StandingsList
          rows={standings}
          myTeamId={myTeamId}
          plain={!started}
          onLongPress={
            league.is_owner
              ? (row) => {
                  if (row.team_id === myTeamId || busy) return;
                  pickHaptic();
                  setConfirm(row.team_id);
                }
              : undefined
          }
          below={(row) =>
            league.is_owner && confirm === row.team_id ? (
              <View style={styles.confirmRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t.confirmRemove(row.team_name)}
                  disabled={busy}
                  onPress={() => void run(() => removeMember(league.id, row.team_id))}
                  style={({ pressed }) => [styles.removeButton, { backgroundColor: theme.danger }, pressed && styles.pressed]}>
                  <ThemedText type="smallBold" style={styles.removeText}>
                    {t.remove}
                  </ThemedText>
                </Pressable>
                <Chip label={t.cancel} selected={false} onPress={() => setConfirm(null)} />
              </View>
            ) : null
          }
        />
      </View>

      {league.is_owner ? (
        <OwnerSettings key={`${league.name}:${league.start_round_number}`} league={league} lastRound={lastRound} starts={data.starts} busy={busy} run={run} />
      ) : (
        <>
          {confirm === 'leave' && <ThemedText style={{ color: theme.danger }}>{t.confirmLeave}</ThemedText>}
          <Button
            label={t.leave}
            variant="secondary"
            loading={busy}
            onPress={() =>
              confirm === 'leave' ? void run(() => leaveLeague(league.id), () => router.replace('/leagues')) : setConfirm('leave')
            }
          />
          {/* «Segnala» (20/12/2026): members who are not the admin report the league's name or photo. */}
          <ReportLink leagueId={league.id} />
        </>
      )}
    </Screen>
  );
}

interface OwnerSettingsProps {
  league: League;
  lastRound: number;
  starts: Map<number, string>;
  busy: boolean;
  run: (action: () => Promise<unknown>) => Promise<void>;
}

function OwnerSettings({ league, lastRound, starts, busy, run }: OwnerSettingsProps) {
  const [name, setName] = useState(league.name);
  const [start, setStart] = useState(league.start_round_number);
  const changed = name.trim() !== league.name || start !== league.start_round_number;

  return (
    <Card outlined style={styles.block}>
      <ThemedText type="smallBold">{t.admin}</ThemedText>
      <TextField label={t.rename} value={name} onChangeText={setName} maxLength={40} />
      <ThemedText type="small" themeColor="textSecondary">
        {t.changeStart}
      </ThemedText>
      <View style={styles.stepper}>
        <Chip label="−" selected={false} onPress={() => setStart((n) => Math.max(1, n - 1))} />
        <ThemedText type="smallBold">{shortDate(starts.get(start))}</ThemedText>
        <Chip label="+" selected={false} onPress={() => setStart((n) => Math.min(lastRound, n + 1))} />
      </View>
      <Button
        label={strings.admin.save}
        loading={busy}
        disabled={!changed || name.trim().length < 2}
        onPress={() =>
          void run(() =>
            updateLeague(league.id, {
              ...(name.trim() !== league.name ? { name: name.trim() } : {}),
              ...(start !== league.start_round_number ? { startRound: start } : {}),
            }),
          )
        }
      />
      <Button
        label={league.closed ? t.reopen : t.closeLeague}
        variant="secondary"
        loading={busy}
        onPress={() => void run(() => updateLeague(league.id, { closed: !league.closed }))}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  heroName: {
    textAlign: 'center',
  },
  editBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  removeButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
  },
  removeText: {
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.7,
  },
  confirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.two,
  },
  qr: {
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  qrText: {
    textAlign: 'center',
  },
  block: {
    gap: Spacing.two,
  },
  // Section title with the same space above and below (Luca, 23/11): 12 and 12.
  section: {
    gap: Spacing.three - Spacing.one,
    marginTop: -Spacing.one,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});

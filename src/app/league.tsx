import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Share, StyleSheet, View } from 'react-native';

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
import { StandingsList } from '@/features/standings/standings-list';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

const t = strings.leagues;

/** One league: invite, standings and, for its admin, the settings. */
export default function LeagueScreen() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const { state } = useTeam();
  const load = useCallback(async () => ({ ...(await loadLeague(id)), lastRound: await lastRoundNumber(), starts: await loadRoundStarts() }), [id]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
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
  const { league, standings, lastRound } = data;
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

      <View style={styles.block}>
        <ThemedText type="smallBold">{t.standings}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.startRound(shortDate(data.starts.get(league.start_round_number)))}
        </ThemedText>
        <StandingsList
          rows={standings}
          myTeamId={myTeamId}
          action={
            league.is_owner
              ? (row) =>
                  row.team_id !== myTeamId && (
                    <Chip
                      label={t.remove}
                      selected={confirm === row.team_id}
                      onPress={() => {
                        if (busy) return;
                        if (confirm === row.team_id) void run(() => removeMember(league.id, row.team_id));
                        else setConfirm(row.team_id);
                      }}
                    />
                  )
              : undefined
          }
        />
        {typeof confirm === 'number' && (
          <ThemedText type="small" style={{ color: theme.danger }}>
            {t.confirmRemove(standings.find((s) => s.team_id === confirm)?.team_name ?? '')}
          </ThemedText>
        )}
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

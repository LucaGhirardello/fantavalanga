import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { usePanelStyle } from '@/components/panel';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Spacing } from '@/constants/theme';
import { Avatar, Price } from '@/features/team/team-builder';
import { useTeam } from '@/features/team/team-context';
import { loadTeamCard } from '@/features/team-card/api';
import { openTeamPoints } from '@/features/team-card/open';
import type { CardAthlete } from '@/features/team-card/team-card';
import { BlockLink } from '@/features/block/block-link';
import { shownTeamName, useBlocks } from '@/features/block/blocks';
import { ReportLink } from '@/features/report/report-link';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { Glass } from '@/grafica/glass';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

const t = strings.teamCard;

/** Team card: photo, name and the line-up of the round in play (never an unlocked change). */
export default function TeamCardScreen() {
  return (
    <Sheet title={t.title}>
      <TeamCardDetails />
    </Sheet>
  );
}

/**
 * If the card breaks while opening (Android app, build 8, 11/12/2026), a message with the
 * reason and a way back instead of an empty screen: the reason tells us what to fix.
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  return (
    <Glass tint="rgba(255, 255, 255, 0.12)">
    <View style={styles.crash}>
      <ThemedText type="subtitle" style={styles.center}>
        {t.crashed}
      </ThemedText>
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.center} selectable>
        {error.message}
      </ThemedText>
      <Button label={strings.athletes.retry} onPress={() => void retry()} />
      <Button label={t.close} variant="secondary" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    </View>
    </Glass>
  );
}

function TeamCardDetails() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const { id, rank, points } = useLocalSearchParams<{ id: string; rank?: string; points?: string }>();
  const teamId = Number(id);
  const load = useCallback(() => loadTeamCard(teamId), [teamId]);
  const { data, error, reload } = useAsync(load);
  const [big, setBig] = useState(false);
  const myTeamId = useTeam().state?.team?.id ?? null;
  const blocks = useBlocks();

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  const lineup = data.lineup;
  // A player you blocked (23/12/2026): neutral name and no photo, only for you.
  const blocked = blocks.teams.has(data.teamId);
  const name = shownTeamName(blocks, data.teamId, data.name);
  const fotoUrl = blocked ? null : data.fotoUrl;

  return (
    <Screen>
      <Stack.Screen options={{ title: name }} />
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.openPhoto} onPress={() => setBig(true)}>
          <TeamPhoto url={fotoUrl} name={name} size={96} />
        </Pressable>
        <ThemedText type="subtitle" style={styles.center}>
          {name}
        </ThemedText>
        {rank && points ? (
          <ThemedText themeColor="textSecondary" style={styles.center}>
            {t.position(Number(rank), Number(points))}
          </ThemedText>
        ) : null}
      </View>

      {lineup === null || data.roundNumber === null ? (
        <ThemedText themeColor="textSecondary" style={styles.center}>
          {t.notLocked}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="smallBold">{t.lineupTitle(data.roundNumber)}</ThemedText>
          <View style={[styles.list, ...panel]}>
            {lineup.map((a, i) => (
              <LineupRow key={a.id} athlete={a} separator={i > 0} borderColor={theme.backgroundSelected} accent={theme.accent} />
            ))}
          </View>
        </>
      )}

      {/* Points round by round and race by race (Luca, 14/12/2026). */}
      {data.roundNumber !== null && (
        <Button label={strings.points.openButton} variant="secondary" onPress={() => openTeamPoints(data.teamId, name)} />
      )}

      {/* «Segnala» (20/12/2026) and «Blocca» (23/12/2026): not on your own team. */}
      {data.teamId !== myTeamId && !blocked && <ReportLink teamId={data.teamId} />}
      {data.teamId !== myTeamId && <BlockLink teamId={data.teamId} blocked={blocked} />}

      <PhotoViewer visible={big} onClose={() => setBig(false)} url={fotoUrl} name={name} />
    </Screen>
  );
}

function LineupRow({ athlete, separator, borderColor, accent }: { athlete: CardAthlete; separator: boolean; borderColor: string; accent: string }) {
  const disciplines = athlete.disciplines.map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d).join(', ');
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push({ pathname: '/athlete', params: { id: String(athlete.id) } })}
      style={[styles.row, separator && { borderTopColor: borderColor, borderTopWidth: StyleSheet.hairlineWidth }]}>
      <Avatar athlete={athlete} />
      <View style={styles.flex}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {athlete.first_name} {athlete.last_name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {athlete.nation}
          {disciplines ? ` · ${disciplines}` : ''}
          {athlete.is_captain ? ' · ' : ''}
          {athlete.is_captain ? (
            <ThemedText type="smallBold" style={{ color: accent }}>
              {t.captain}
            </ThemedText>
          ) : null}
        </ThemedText>
      </View>
      <Price value={athlete.price} />
    </Pressable>
  );
}

/** The photo (or the initials) large, full screen; a tap or the button closes it. */
function PhotoViewer({ visible, onClose, url, name }: { visible: boolean; onClose: () => void; url: string | null; name: string }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable accessibilityRole="button" accessibilityLabel={t.closePhoto} onPress={onClose} style={styles.viewer}>
        <TeamPhoto url={url} name={name} size={320} />
        <Pressable accessibilityRole="button" accessibilityLabel={t.closePhoto} onPress={onClose} hitSlop={8} style={styles.close}>
          <Ionicons name="close" size={28} color="#FFFFFF" />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  list: { borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: MinTouch, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  crash: { flex: 1, justifyContent: 'center', gap: Spacing.three, padding: Spacing.four, backgroundColor: '#1B3460' },
  viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.92)' },
  close: { position: 'absolute', top: 48, right: Spacing.three, width: MinTouch, height: MinTouch, alignItems: 'center', justifyContent: 'center' },
});

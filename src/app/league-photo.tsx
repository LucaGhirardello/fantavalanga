import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { LeaguePhoto } from '@/features/league-photo/league-photo';
import { removeLeaguePhoto, uploadLeaguePhoto } from '@/features/league-photo/upload';
import { loadMyLeagues } from '@/features/leagues/api';
import { pickPhoto, squarePhoto, type PhotoSource } from '@/features/team-photo/upload';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

const t = strings.leaguePhoto;
// The same buttons and messages as the team photo.
const p = strings.teamPhoto;

/** Add, change or remove the photo of a league (its admin only). */
export default function LeaguePhotoScreen() {
  return (
    <Sheet title={t.title}>
      <LeaguePhotoEditor />
    </Sheet>
  );
}

function LeaguePhotoEditor() {
  const theme = useTheme();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(async () => (await loadMyLeagues()).find((l) => l.id === id) ?? null, [id]);
  const { data: league, loading, reload } = useAsync(load);
  const [busy, setBusy] = useState<PhotoSource | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!league) return loading ? <Message /> : <Message text={strings.leagues.errors.not_league_member} />;
  const url = league.foto_url ?? null;

  async function choose(source: PhotoSource) {
    setError(null);
    try {
      const asset = await pickPhoto(source);
      if (!asset) return;
      setBusy(source);
      const photo = await squarePhoto(asset);
      await uploadLeaguePhoto(id, photo, url);
      // The league page reloads when it is shown again.
      if (router.canGoBack()) router.back();
      else await reload();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code === 'camera_denied' ? p.cameraDenied : code === 'too_big' ? p.tooBig : code === 'not_league_owner' ? t.onlyAdmin : p.error);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError(null);
    setBusy('remove');
    try {
      await removeLeaguePhoto(id, url);
      await reload();
    } catch {
      setError(p.error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <View style={styles.preview}>
        <LeaguePhoto url={url} name={league.name} size={112} />
        <ThemedText type="subtitle" style={styles.center}>
          {league.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {!league.is_owner ? t.onlyAdmin : url ? t.where : t.why}
        </ThemedText>
      </View>
      {league.is_owner && (
        <>
          <Button label={p.library} onPress={() => void choose('library')} loading={busy === 'library'} disabled={busy !== null} />
          {Platform.OS !== 'web' && (
            <Button label={p.camera} variant="secondary" onPress={() => void choose('camera')} loading={busy === 'camera'} disabled={busy !== null} />
          )}
          {url && <Button label={p.remove} variant="secondary" onPress={() => void remove()} loading={busy === 'remove'} disabled={busy !== null} />}
        </>
      )}
      {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
});

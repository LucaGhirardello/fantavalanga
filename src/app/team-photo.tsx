import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { rememberTeamPhoto } from '@/features/team-photo/use-team-photos';
import { pickPhoto, removeTeamPhoto, squarePhoto, uploadTeamPhoto, type PhotoSource } from '@/features/team-photo/upload';
import { useTeam } from '@/features/team/team-context';
import { useTheme } from '@/hooks/use-theme';

const t = strings.teamPhoto;

/** Add, change or remove the team photo (SPEC 5b, A8). */
export default function TeamPhotoScreen() {
  return (
    // Opens tall (P13, 23/11): the buttons are always in view, never under the tab bar.
    <Sheet title={t.title} startFull>
      <TeamPhotoEditor />
    </Sheet>
  );
}

function TeamPhotoEditor() {
  const theme = useTheme();
  const { state, photoUrl, setPhotoUrl } = useTeam();
  const [busy, setBusy] = useState<PhotoSource | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const team = state?.team;
  if (!team) return null;

  async function choose(source: PhotoSource) {
    setError(null);
    try {
      const asset = await pickPhoto(source);
      if (!asset) return;
      setBusy(source);
      const photo = await squarePhoto(asset);
      const url = await uploadTeamPhoto(team!.id, photo, photoUrl);
      setPhotoUrl(url);
      rememberTeamPhoto(team!.id, url);
      if (router.canGoBack()) router.back();
    } catch (e) {
      const code = e instanceof Error ? e.message : '';
      setError(code === 'camera_denied' ? t.cameraDenied : code === 'too_big' ? t.tooBig : t.error);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setError(null);
    setBusy('remove');
    try {
      await removeTeamPhoto(team!.id, photoUrl);
      setPhotoUrl(null);
      rememberTeamPhoto(team!.id, null);
    } catch {
      setError(t.error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <View style={styles.preview}>
        <TeamPhoto url={photoUrl} name={team.name} size={96} />
        <ThemedText type="subtitle">{team.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {photoUrl ? t.where : t.why}
        </ThemedText>
      </View>
      <Button label={t.library} onPress={() => void choose('library')} loading={busy === 'library'} disabled={busy !== null} />
      {Platform.OS !== 'web' && (
        <Button label={t.camera} variant="secondary" onPress={() => void choose('camera')} loading={busy === 'camera'} disabled={busy !== null} />
      )}
      {photoUrl && <Button label={t.remove} variant="secondary" onPress={() => void remove()} loading={busy === 'remove'} disabled={busy !== null} />}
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

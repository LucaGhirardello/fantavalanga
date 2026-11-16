import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { removeTeamPhoto } from '@/features/team-photo/upload';
import { rememberTeamPhoto } from '@/features/team-photo/use-team-photos';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

const t = strings.admin.photos;

async function loadPhotos() {
  return must(
    await supabase.from('teams').select('id, name, foto_url').not('foto_url', 'is', null).order('id', { ascending: false }).limit(200),
    'read team photos',
  );
}

/** Team photos (SPEC 5b, A8): the admin can take off one that is not appropriate. */
export default function AdminPhotos() {
  const theme = useTheme();
  const { data, error, reload } = useAsync(loadPhotos, { refreshOnFocus: true });
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const remove = useCallback(
    async (team: { id: number; foto_url: string | null }) => {
      setBusy(team.id);
      setMessage(null);
      try {
        await removeTeamPhoto(team.id, team.foto_url);
        rememberTeamPhoto(team.id, null);
        await reload();
      } catch (e) {
        setMessage(strings.admin.error(e instanceof Error ? e.message : String(e)));
      } finally {
        setBusy(null);
      }
    },
    [reload],
  );

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      {data.length === 0 && <ThemedText>{t.none}</ThemedText>}
      {data.map((team) => (
        <Card key={team.id} style={styles.row}>
          <TeamPhoto url={team.foto_url} name={team.name} size={64} />
          <View style={styles.flex}>
            <ThemedText type="smallBold" numberOfLines={1}>
              {team.name}
            </ThemedText>
            <Button label={t.remove} variant="secondary" onPress={() => void remove(team)} loading={busy === team.id} disabled={busy !== null} />
          </View>
        </Card>
      ))}
      {message && <ThemedText style={{ color: theme.danger }}>{message}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
    gap: Spacing.two,
  },
});

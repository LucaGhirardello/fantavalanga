import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { LeaguePhoto } from '@/features/league-photo/league-photo';
import { TeamPhoto } from '@/features/team-photo/team-photo';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime } from '@/lib/format';
import { supabase } from '@/lib/supabase';

const t = strings.admin.reports;

interface Item {
  team_id: number | null;
  league_id: number | null;
  name: string;
  foto_url: string | null;
  name_reported: boolean;
  photo_reported: boolean;
  /** Since 25/12/2026: a player blocked the team's owner. */
  block_reported?: boolean;
  reporters: number;
  first_at: string;
}

type Action = 'remove_photo' | 'reset_name' | 'dismiss';

/**
 * Admin → Segnalazioni di nomi e foto (20/12/2026): open reports, oldest first, with the
 * actions. Since 25/12 a block is a report too (the team of the blocked player).
 */
export default function AdminReports() {
  const theme = useTheme();
  const [items, setItems] = useState<Item[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    supabase.rpc('admin_reports').then(({ data, error }) => {
      if (error) setLoadError(true);
      else setItems((data as unknown as Item[]) ?? []);
    });
  }, []);
  useEffect(load, [load]);

  async function act(item: Item, action: Action) {
    if (busy) return;
    setBusy(true);
    setActionError(false);
    const { error } = await supabase.rpc('admin_moderate', { p_team_id: item.team_id, p_league_id: item.league_id, p_action: action });
    setBusy(false);
    if (error) setActionError(true);
    else load();
  }

  if (loadError) return <Message text={t.loadError} />;
  if (!items) return <Message />;

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      {actionError && <ThemedText style={{ color: theme.danger }}>{t.error}</ThemedText>}
      {items.length === 0 && <ThemedText themeColor="textSecondary">{t.empty}</ThemedText>}
      {items.map((r) => (
        <Card key={`${r.team_id ?? ''}-${r.league_id ?? ''}`}>
          <View style={styles.head}>
            {r.team_id !== null ? <TeamPhoto url={r.foto_url} name={r.name} size={56} /> : <LeaguePhoto url={r.foto_url} name={r.name} size={56} />}
            <View style={styles.text}>
              <ThemedText type="smallBold" selectable>
                {r.team_id !== null ? t.team : t.league}: {r.name}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {t.what(r.name_reported, r.photo_reported, r.block_reported ?? false)} · {t.reporters(r.reporters)} · {formatDateTime(r.first_at)}
              </ThemedText>
            </View>
          </View>
          <View style={styles.row}>
            {r.foto_url && <Chip label={t.removePhoto} selected={false} onPress={() => void act(r, 'remove_photo')} />}
            <Chip label={t.resetName} selected={false} onPress={() => void act(r, 'reset_name')} />
            <Chip label={t.dismiss} selected={false} onPress={() => void act(r, 'dismiss')} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.one },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.two },
});

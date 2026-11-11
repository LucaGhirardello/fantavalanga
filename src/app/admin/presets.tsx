import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAthletes } from '@/features/athletes/use-athletes';
import { loadPresetTeams } from '@/features/team/preset-teams';
import { lineupProblems } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';

const t = strings.admin.presets;

/** Ready-made teams for "Fammi una squadra" (A5): made from the admin's own current team. */
export default function AdminPresets() {
  const theme = useTheme();
  const { data, error, reload } = useAsync(() => loadPresetTeams(true));
  const { draft } = useTeam();
  const { athletes } = useAthletes();
  const [name, setName] = useState('');
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const byId = new Map(athletes.map((a) => [a.id, a]));

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const mine = draft.athleteIds.flatMap((id) => byId.get(id) ?? []);
  const valid = mine.length === 6 && lineupProblems(mine, draft.captainId ?? mine[0]?.id ?? null).length === 0;

  async function run(what: PromiseLike<{ error: { message: string } | null }>, ok: string) {
    const { error: e } = await what;
    setMessage(e ? { text: strings.admin.error(e.message), error: true } : { text: ok, error: false });
    if (!e) await reload();
  }

  async function create() {
    const season = await fetchCurrentSeason();
    await run(
      supabase.from('preset_teams').insert({ season, name: name.trim(), athlete_ids: draft.athleteIds, captain_id: draft.captainId, sort: data!.length }),
      t.created,
    );
    setName('');
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      <Card outlined>
        <ThemedText type="smallBold">{t.fromMine}</ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary">
          {mine.length > 0 ? mine.map((a) => a.last_name).join(' · ') : t.noTeam}
        </ThemedText>
        <TextField label={t.name} value={name} onChangeText={setName} placeholder={t.namePlaceholder} maxLength={40} />
        <Button label={t.create} onPress={create} disabled={!valid || name.trim().length < 2} />
        {!valid && (
          <ThemedText type="footnote" themeColor="textSecondary">
            {t.needValid}
          </ThemedText>
        )}
      </Card>
      {message && <ThemedText style={message.error ? { color: theme.danger } : undefined}>{message.text}</ThemedText>}
      {data.length === 0 && <ThemedText themeColor="textSecondary">{t.none}</ThemedText>}
      {data.map((p) => (
        <Card key={p.id}>
          <ThemedText type="smallBold">
            {p.name}
            {p.active ? '' : ` · ${t.hidden}`}
          </ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary">
            {p.athlete_ids.map((id) => byId.get(id)?.last_name ?? `#${id}`).join(' · ')}
          </ThemedText>
          <View style={styles.row}>
            <Button
              label={p.active ? t.hide : t.show}
              variant="secondary"
              onPress={() => run(supabase.from('preset_teams').update({ active: !p.active }).eq('id', p.id), t.saved)}
            />
            <Button label={t.remove} variant="secondary" onPress={() => run(supabase.from('preset_teams').delete().eq('id', p.id), t.removed)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
});

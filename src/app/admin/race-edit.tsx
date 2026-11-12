import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { deleteRace, loadRaceForEdit, saveRace, type RaceRecord } from '@/features/admin/api';
import { DISCIPLINES, raceRowFromForm, raceStatus, type RaceForm } from '@/features/admin/race-form';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatDateIt, isoToRomeTime } from '@/lib/rome-time';

const t = strings.admin.raceEdit;

const formFrom = (race: RaceRecord | null): RaceForm => ({
  race_date: race ? formatDateIt(race.race_date) : '',
  time: race?.start_time ? isoToRomeTime(race.start_time) : '',
  time2: race?.run2_time ? isoToRomeTime(race.run2_time) : '',
  watch_channel: race?.watch_channel ?? '',
  watch_url: race?.watch_url ?? '',
  location: race?.location ?? '',
  country: race?.country ?? '',
  discipline: race?.discipline ?? '',
  gender: race?.gender ?? '',
  cancelled: race?.status === 'cancelled',
  is_world_champs: race?.is_world_champs ?? false,
  is_finals: race?.is_finals ?? false,
  results_official: race?.results_official ?? false,
});

/** Edit a race of the calendar (with ?id=…) or add a new one (without). */
export default function AdminRaceEdit() {
  const params = useLocalSearchParams<{ id?: string }>();
  const raceId = params.id ? Number(params.id) : null;
  const load = useCallback(() => loadRaceForEdit(raceId), [raceId]);
  const { data, error, reload } = useAsync(load);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  return <RaceEditor key={raceId ?? 'new'} {...data} />;
}

function RaceEditor({ race, rounds, hasResults }: Awaited<ReturnType<typeof loadRaceForEdit>>) {
  const theme = useTheme();
  const [form, setForm] = useState<RaceForm>(() => formFrom(race));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const set = (patch: Partial<RaceForm>) => setForm((f) => ({ ...f, ...patch }));

  async function save() {
    const result = raceRowFromForm(form, rounds);
    if ('error' in result) {
      setMessage(t.errors[result.error]);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const id = await saveRace(race?.id ?? null, result.row, raceStatus(form.cancelled, hasResults), race?.round_id ?? null);
      router.replace({ pathname: '/admin/race', params: { id: String(id) } });
    } catch (e) {
      setMessage(strings.admin.error(e instanceof Error ? e.message : String(e)));
      setBusy(false);
    }
  }

  async function remove() {
    if (!race) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await deleteRace(race.id, race.round_id);
      router.replace('/admin/races');
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      setMessage(text === 'has_results' ? t.hasResults : strings.admin.error(text));
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: race ? t.titleEdit : t.titleNew }} />
      {race?.fis_race_id && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.fisLinked}
        </ThemedText>
      )}
      <Card outlined style={styles.form}>
        <TextField label={t.date} value={form.race_date} onChangeText={(race_date) => set({ race_date })} placeholder="12/03/2027" />
        <TextField label={t.time} value={form.time} onChangeText={(time) => set({ time })} placeholder="10:30" />
        <TextField label={t.time2} value={form.time2} onChangeText={(time2) => set({ time2 })} placeholder="13:30" />
        <TextField label={t.location} value={form.location} onChangeText={(location) => set({ location })} />
        <TextField
          label={t.country}
          value={form.country}
          autoCapitalize="characters"
          maxLength={3}
          onChangeText={(country) => set({ country })}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {t.discipline}
        </ThemedText>
        <View style={styles.wrap}>
          {DISCIPLINES.map((d) => (
            <Chip key={d} label={strings.disciplines[d]} selected={form.discipline === d} onPress={() => set({ discipline: d })} />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t.gender}
        </ThemedText>
        <View style={styles.wrap}>
          {(['M', 'F'] as const).map((g) => (
            <Chip key={g} label={strings.genders[g]} selected={form.gender === g} onPress={() => set({ gender: g })} />
          ))}
        </View>
        <View style={styles.wrap}>
          <Chip label={t.cancelled} selected={form.cancelled} onPress={() => set({ cancelled: !form.cancelled })} />
          <Chip label={t.worldChamps} selected={form.is_world_champs} onPress={() => set({ is_world_champs: !form.is_world_champs })} />
          <Chip label={t.finals} selected={form.is_finals} onPress={() => set({ is_finals: !form.is_finals })} />
          <Chip label={t.official} selected={form.results_official} onPress={() => set({ results_official: !form.results_official })} />
        </View>
        <TextField label={t.watchChannel} value={form.watch_channel} maxLength={40} onChangeText={(watch_channel) => set({ watch_channel })} placeholder="Rai 2" />
        <TextField
          label={t.watchUrl}
          value={form.watch_url}
          autoCapitalize="none"
          keyboardType="url"
          onChangeText={(watch_url) => set({ watch_url })}
          placeholder="https://www.raiplay.it/dirette/rai2"
        />
        <ThemedText type="small" themeColor="textSecondary">
          {t.lockHint}
        </ThemedText>
        {message && <ThemedText style={{ color: theme.danger }}>{message}</ThemedText>}
        <Button label={strings.admin.save} onPress={save} loading={busy} />
        <Button label={strings.admin.cancel} variant="secondary" onPress={() => router.back()} />
      </Card>
      {race && !hasResults && (
        <>
          {confirmDelete && <ThemedText style={{ color: theme.danger }}>{t.confirmDelete}</ThemedText>}
          <Button label={t.delete} variant="secondary" onPress={remove} loading={busy} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.two,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});

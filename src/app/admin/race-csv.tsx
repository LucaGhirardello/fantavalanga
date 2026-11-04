import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Fonts, Spacing } from '@/constants/theme';
import { loadCsvContext, saveCsvResults } from '@/features/admin/api';
import { raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { parseResultsCsv } from '@/sync/csv-results';

const t = strings.admin.csv;

export default function AdminRaceCsv() {
  const theme = useTheme();
  const raceId = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(() => loadCsvContext(raceId), [raceId]);
  const { data, error, reload } = useAsync(load);
  const [text, setText] = useState('');
  const [checked, setChecked] = useState('');
  const [official, setOfficial] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const twoRuns = data?.race.discipline === 'SL' || data?.race.discipline === 'GS';
  const parsed = useMemo(
    () => (data && checked ? parseResultsCsv(checked, data.athletes, twoRuns) : null),
    [data, checked, twoRuns],
  );

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const ready = parsed !== null && parsed.problems.length === 0 && checked === text;

  async function save() {
    if (!parsed) return;
    setBusy(true);
    setSaveError(null);
    try {
      await saveCsvResults(raceId, parsed.rows, official, data!.race.status === 'cancelled');
      router.replace({ pathname: '/admin/race', params: { id: String(raceId) } });
    } catch (e) {
      setSaveError(strings.admin.error(e instanceof Error ? e.message : String(e)));
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText type="smallBold">{raceTitle(data.race)}</ThemedText>
      <ThemedText type="small">{t.intro}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.columns}
      </ThemedText>
      <Card>
        <ThemedText type="small" style={styles.mono}>
          {t.example}
        </ThemedText>
      </Card>
      <TextField
        value={text}
        onChangeText={setText}
        placeholder={t.placeholder}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.area, styles.mono]}
      />
      <Button label={t.check} variant="secondary" onPress={() => setChecked(text)} disabled={text.trim() === ''} />

      {parsed && checked === text && (
        <Card outlined style={styles.result}>
          {parsed.problems.length === 0 ? (
            <>
              <ThemedText type="smallBold">{t.ok(parsed.rows.length)}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t.replaceWarning} {t.fisWarning}
              </ThemedText>
            </>
          ) : (
            parsed.problems.map((p, i) => (
              <View key={i}>
                <ThemedText type="small" style={{ color: theme.danger }}>
                  {t.line(p.line)}: {t.problems[p.code]}
                </ThemedText>
                {p.text !== '' && (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.mono} numberOfLines={1}>
                    {p.text}
                  </ThemedText>
                )}
              </View>
            ))
          )}
        </Card>
      )}

      {ready && (
        <>
          <View style={styles.row}>
            <Chip label={t.official} selected={official} onPress={() => setOfficial(!official)} />
          </View>
          <Button label={t.save} onPress={save} loading={busy} />
        </>
      )}
      {saveError && <ThemedText style={{ color: theme.danger }}>{saveError}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  area: {
    minHeight: 180,
    paddingVertical: Spacing.two,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  mono: {
    fontFamily: Fonts?.mono,
  },
  result: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
  },
});

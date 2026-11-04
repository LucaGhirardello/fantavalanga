import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadCatalog, loadGenderAthletes, loadRace, setInjuryDnf } from '@/features/admin/api';
import { JuryPanel } from '@/features/admin/jury-panel';
import { raceState, raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatWeekday } from '@/lib/format';

const t = strings.admin.race;

export default function AdminRace() {
  const theme = useTheme();
  const raceId = Number(useLocalSearchParams<{ id: string }>().id);
  const load = useCallback(async () => {
    const [race, catalog] = await Promise.all([loadRace(raceId), loadCatalog()]);
    return { ...race, catalog, athletes: await loadGenderAthletes(race.race.gender) };
  }, [raceId]);
  const { data, error, loading, reload } = useAsync(load, { refreshOnFocus: true });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  const { race, results, jury, catalog, athletes } = data;

  async function toggleInjury(athleteId: number, injury: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      await setInjuryDnf(raceId, athleteId, injury);
      await reload();
    } catch (e) {
      setMessage(strings.admin.error(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: raceTitle(race) }} />
      <ThemedText type="small" themeColor="textSecondary">
        {strings.points.round(race.round_number)} · {formatWeekday(race.race_date)} · {raceState(race)}
      </ThemedText>
      <View style={styles.wrap}>
        <Chip
          label={strings.admin.raceEdit.edit}
          selected={false}
          onPress={() => router.push({ pathname: '/admin/race-edit', params: { id: String(raceId) } })}
        />
        <Chip
          label={strings.admin.csv.open}
          selected={false}
          onPress={() => router.push({ pathname: '/admin/race-csv', params: { id: String(raceId) } })}
        />
      </View>

      <JuryPanel raceId={raceId} results={results} jury={jury} catalog={catalog} athletes={athletes} onChanged={reload} />

      {/* Results */}
      <ThemedText type="smallBold">{t.results}</ThemedText>
      {message && <ThemedText style={{ color: theme.danger }}>{message}</ThemedText>}
      {results.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t.noResults}
        </ThemedText>
      ) : (
        <>
          <ThemedText type="small" themeColor="textSecondary">
            {t.injuryHint}
          </ThemedText>
          {results.map((r) => (
            <View key={r.athlete_id} style={[styles.line, styles.result]}>
              <ThemedText type="small" style={styles.rank}>
                {r.rank ?? '–'}
              </ThemedText>
              <ThemedText type="small" style={styles.flex}>
                {r.name} ({r.nation}){r.status !== 'OK' ? ` · ${strings.resultStatus[r.status] ?? r.status}` : ''}
              </ThemedText>
              {r.status === 'DNF' && (
                <Chip
                  label={t.injury}
                  selected={r.injury_dnf}
                  onPress={() => {
                    if (!busy) void toggleInjury(r.athlete_id, !r.injury_dnf);
                  }}
                />
              )}
            </View>
          ))}
        </>
      )}
      {loading && <ThemedText type="small">{strings.admin.loading}</ThemedText>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  result: {
    paddingVertical: Spacing.one,
  },
  rank: {
    width: 28,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});

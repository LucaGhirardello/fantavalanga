import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadCatalog, loadGenderAthletes, loadRace, loadRaces } from '@/features/admin/api';
import { recentRaces } from '@/features/admin/jury';
import { JuryPanel } from '@/features/admin/jury-panel';
import { raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { formatWeekday } from '@/lib/format';

const t = strings.admin.jury;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/** Quick jury bonuses: pick one of the races of the last week, then award. */
export default function AdminJury() {
  const { data: races, error, reload } = useAsync(loadRaces, { refreshOnFocus: true });
  const [picked, setPicked] = useState<number | null>(null);

  const today = todayInItaly();
  const recent = useMemo(() => recentRaces(races ?? [], today), [races, today]);
  // By default the latest race already started (today or before).
  const raceId = picked ?? recent.find((r) => r.race_date <= today)?.id ?? recent[0]?.id ?? null;

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!races) return <Message />;

  return (
    <Screen keyboardShouldPersistTaps="handled">
      {recent.length === 0 ? (
        <ThemedText>{t.noRecent}</ThemedText>
      ) : (
        <>
          <ThemedText type="small">{t.pickRace}</ThemedText>
          <View style={styles.wrap}>
            {recent.map((r) => (
              <Chip
                key={r.id}
                label={`${r.race_date === today ? t.today : formatWeekday(r.race_date)} · ${raceTitle(r)}`}
                selected={raceId === r.id}
                onPress={() => setPicked(r.id)}
              />
            ))}
          </View>
        </>
      )}
      {raceId !== null && <RaceJury key={raceId} raceId={raceId} />}
    </Screen>
  );
}

function RaceJury({ raceId }: { raceId: number }) {
  const load = useCallback(async () => {
    const [race, catalog] = await Promise.all([loadRace(raceId), loadCatalog()]);
    return { ...race, catalog, athletes: await loadGenderAthletes(race.race.gender) };
  }, [raceId]);
  const { data, error, reload } = useAsync(load);

  if (error) return <ThemedText>{strings.admin.error(error)}</ThemedText>;
  if (!data) return <ThemedText type="small">{strings.admin.loading}</ThemedText>;
  return (
    <JuryPanel
      raceId={raceId}
      results={data.results}
      jury={data.jury}
      catalog={data.catalog}
      athletes={data.athletes}
      onChanged={reload}
    />
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
});

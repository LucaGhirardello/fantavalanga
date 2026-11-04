import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadRaces } from '@/features/admin/api';
import { raceState, raceTitle } from '@/features/admin/race-label';
import { useAsync } from '@/hooks/use-async';
import { formatWeekday } from '@/lib/format';

export default function AdminRaces() {
  const { data, error, loading, reload } = useAsync(loadRaces, { refreshOnFocus: true });
  const [all, setAll] = useState(false);

  // Most recent first: the races the admin is working on are at the top.
  const races = useMemo(
    () => (data ?? []).filter((r) => all || r.status === 'completed').reverse(),
    [data, all],
  );

  if (error) {
    return (
      <Message text={strings.admin.error(error)}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (loading && !data) return <Message />;

  return (
    <Screen>
      <View style={styles.row}>
        <Chip label={strings.admin.raceList.withResults} selected={!all} onPress={() => setAll(false)} />
        <Chip label={strings.admin.raceList.all} selected={all} onPress={() => setAll(true)} />
      </View>
      <Button label={strings.admin.raceEdit.add} variant="secondary" onPress={() => router.push('/admin/race-edit')} />
      {races.length === 0 && <ThemedText>{strings.admin.raceList.empty}</ThemedText>}
      {races.map((race) => (
        <Card key={race.id} onPress={() => router.push({ pathname: '/admin/race', params: { id: String(race.id) } })}>
          <ThemedText type="smallBold">{raceTitle(race)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {strings.points.round(race.round_number)} · {formatWeekday(race.race_date)} · {raceState(race)}
          </ThemedText>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});

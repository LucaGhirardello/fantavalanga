import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { raceTitle } from '@/features/admin/race-label';
import { loadCalendar, type CalendarRace } from '@/features/races/api';
import { currentRoundIndex } from '@/features/races/race-detail';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { formatDay, formatWeekday } from '@/lib/format';
import { isoToRomeTime } from '@/lib/rome-time';

const t = strings.calendar;
const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

/** Every round of the season with its races; from the current round on, past ones on request. */
export default function CalendarScreen() {
  const { data, error, reload } = useAsync(loadCalendar, { refreshOnFocus: true });
  const [showPast, setShowPast] = useState(false);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  const first = currentRoundIndex(data, todayInItaly());
  const visible = showPast ? data : data.slice(first);

  return (
    <Screen>
      {!showPast && first > 0 && <Button label={t.showPast} variant="secondary" onPress={() => setShowPast(true)} />}
      {visible.map((round) => (
        <View key={round.id} style={styles.round}>
          <ThemedText type="smallBold">{t.round(round.number, formatDay(round.start_date), formatDay(round.end_date))}</ThemedText>
          {round.races.map((race) => (
            <RaceLine key={race.id} race={race} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

function RaceLine({ race }: { race: CalendarRace }) {
  const theme = useTheme();
  const cancelled = race.status === 'cancelled';
  const details = [
    formatWeekday(race.race_date),
    race.start_time ? isoToRomeTime(race.start_time) : null,
    race.is_world_champs ? t.worlds : null,
    race.is_finals ? t.finals : null,
    cancelled ? t.cancelled : race.status === 'completed' ? (race.results_official ? t.official : t.provisional) : null,
  ].filter(Boolean);
  return (
    <Card onPress={() => router.push({ pathname: '/race', params: { id: String(race.id) } })} style={cancelled && styles.cancelled}>
      <ThemedText type="small" style={cancelled ? { textDecorationLine: 'line-through', color: theme.textSecondary } : undefined}>
        {raceTitle(race)}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {details.join(' · ')}
      </ThemedText>
    </Card>
  );
}

const styles = StyleSheet.create({
  round: {
    gap: Spacing.two,
  },
  cancelled: {
    opacity: 0.7,
  },
});

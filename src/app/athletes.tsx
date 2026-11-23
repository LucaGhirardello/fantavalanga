import { useCallback, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Message, Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadPeriods } from '@/features/standings/api';
import { loadAthleteStandings } from '@/features/standings/more-api';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { eventDates } from '@/features/races/events';

const t = strings.athleteStandings;

/** Athletes ranked by fantasy points, in the season or in one round. */
export default function AthleteStandingsScreen() {
  const periods = useAsync(loadPeriods);
  const [round, setRound] = useState<number | null>(null);
  const [search, setSearch] = useState('');

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t.season} selected={round === null} onPress={() => setRound(null)} />
        {(periods.data?.rounds ?? []).map((r) => (
          <Chip
            key={r.id}
            label={eventDates(r.end_date, r.end_date).toLowerCase()}
            selected={round === r.number}
            onPress={() => setRound(r.number)}
          />
        ))}
      </ScrollView>
      <TextField value={search} onChangeText={setSearch} placeholder={t.search} autoCorrect={false} />
      <Ranking key={String(round)} round={round} search={search} />
    </Screen>
  );
}

function Ranking({ round, search }: { round: number | null; search: string }) {
  const theme = useTheme();
  const load = useCallback(() => loadAthleteStandings(round), [round]);
  const { data, error, reload } = useAsync(load);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((r) => !q || `${r.first_name} ${r.last_name}`.toLowerCase().includes(q)).slice(0, 100);
  }, [data, search]);

  if (error) return <Message text={strings.admin.error(error)}><Button label={strings.athletes.retry} onPress={reload} /></Message>;
  if (!data) return <ThemedText type="small">{strings.admin.loading}</ThemedText>;
  if (data.length === 0) return <ThemedText>{t.empty}</ThemedText>;
  return (
    <View>
      {rows.map((r) => (
        <Pressable
          key={r.athlete_id}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/athlete', params: { id: String(r.athlete_id) } })}
          style={[styles.row, { borderBottomColor: theme.backgroundSelected }]}>
          <ThemedText type="smallBold" style={styles.rank}>
            {r.rank}
          </ThemedText>
          <View style={styles.flex}>
            <ThemedText type="small">
              {r.first_name} {r.last_name}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {r.nation} · {r.price} {strings.athletes.credits} · {t.races(r.races)}
            </ThemedText>
          </View>
          <ThemedText type="smallBold">{strings.standings.points(r.points)}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rank: {
    width: 32,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
});

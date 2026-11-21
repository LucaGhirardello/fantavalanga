import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';

import { loadMyGeneralRow } from './api';

const t = strings.competition;

/** The championship everyone plays in: position of my team, opens the general standings. */
export function CompetitionCard({ teamId }: { teamId: number | null }) {
  const theme = useTheme();
  // Only your row (thousands of teams: never the whole list here).
  const load = useCallback(() => loadMyGeneralRow(teamId), [teamId]);
  const { data } = useAsync(load, { refreshOnFocus: true });
  const mine = data?.mine;

  return (
    <Card onPress={() => router.push('/standings')} style={styles.card}>
      <View style={[styles.badge, { backgroundColor: theme.accent }]}>
        <Ionicons name="trophy" size={22} color={theme.onAccent} />
      </View>
      <View style={styles.flex}>
        <ThemedText type="smallBold">{t.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {mine ? t.position(mine.rank, mine.points) : data?.any ? t.open : t.notYet}
        </ThemedText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: Spacing.half,
  },
});

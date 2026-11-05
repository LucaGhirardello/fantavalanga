import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Message, Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { loadMyLeagues } from '@/features/leagues/api';
import { loadSuperLeague } from '@/features/standings/more-api';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';

const t = strings.superLeague;

/** Super Lega: the leagues ranked by the average points of their teams (public). */
export default function SuperLeagueScreen() {
  const theme = useTheme();
  const { session } = useAuth();
  const load = useCallback(async () => {
    const [rows, mine] = await Promise.all([loadSuperLeague(), session ? loadMyLeagues().catch(() => []) : Promise.resolve([])]);
    return { rows, mine: new Set(mine.map((l) => l.id)) };
  }, [session]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;

  return (
    <Screen>
      <ThemedText type="small" themeColor="textSecondary">
        {t.intro}
      </ThemedText>
      {data.rows.length === 0 && <ThemedText>{t.empty}</ThemedText>}
      <View>
        {data.rows.map((row) => {
          const mine = data.mine.has(row.league_id);
          return (
            <View
              key={row.league_id}
              style={[styles.row, { borderBottomColor: theme.backgroundSelected }, mine && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold" style={styles.rank}>
                {row.rank <= 3 ? ['🥇', '🥈', '🥉'][row.rank - 1] : row.rank}
              </ThemedText>
              <View style={styles.flex}>
                <ThemedText type={mine ? 'smallBold' : 'small'} numberOfLines={1}>
                  {row.league_name}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {[t.members(row.members), mine ? t.mine : null].filter(Boolean).join(' · ')}
                </ThemedText>
              </View>
              <ThemedText type="smallBold">{t.average(Number(row.points))}</ThemedText>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  rank: {
    width: 32,
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});

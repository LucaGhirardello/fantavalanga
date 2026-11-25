import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { usePanelStyle } from '@/components/panel';
import { Button } from '@/components/button';
import { Message, Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { blockReason } from '@/features/athletes/athlete-list';
import { pointsPerCredit, type ListedAthlete } from '@/features/athletes/filter';
import { racesLeft, useSeasonStats } from '@/features/athletes/stats';
import { useAthletes } from '@/features/athletes/use-athletes';
import { Avatar } from '@/features/team/team-builder';
import { useTeam } from '@/features/team/team-context';
import { useTheme } from '@/hooks/use-theme';

const t = strings.compare;

/** Two athletes side by side, row by row, the better value highlighted (A6). */
export default function CompareScreen() {
  return (
    <Sheet title={t.title} startFull>
      <Compare />
    </Sheet>
  );
}

function Compare() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const params = useLocalSearchParams<{ a: string; b: string }>();
  const { athletes } = useAthletes();
  const { stats, upcoming } = useSeasonStats();
  const team = useTeam();
  const pair = [Number(params.a), Number(params.b)].map((id) => athletes.find((x) => x.id === id));
  if (!pair[0] || !pair[1]) return <Message />;
  const [a, b] = pair as [ListedAthlete, ListedAthlete];

  const byId = new Map(athletes.map((x) => [x.id, x]));
  const lineup = team.draft.athleteIds.flatMap((id) => byId.get(id) ?? []);
  // Not once the weekly change is confirmed (final, Luca 24/11).
  const transferDone = !!team.state?.previous_lineup && (team.state?.transfers_used ?? 0) > 0;
  const canTake = team.state?.editable === true && !transferDone;

  const values = (x: ListedAthlete) => {
    const s = stats.get(x.id);
    return {
      price: x.price,
      points: s?.points ?? 0,
      form: s?.form ?? 0,
      left: racesLeft(x, upcoming),
      value: Math.round(pointsPerCredit(s?.points ?? 0, x.price) * 10) / 10,
    };
  };
  const va = values(a);
  const vb = values(b);
  // Lower is better only for the price.
  const rows: { key: keyof typeof va; label: string; lowerBetter?: boolean }[] = [
    { key: 'price', label: t.price, lowerBetter: true },
    { key: 'points', label: t.points },
    { key: 'form', label: t.form },
    { key: 'left', label: t.racesLeft },
    { key: 'value', label: t.value },
  ];

  const take = (x: ListedAthlete) => {
    team.add(x.id);
    router.back();
  };

  return (
    <Screen>
      <View style={styles.heads}>
        {[a, b].map((x) => (
          <View key={x.id} style={styles.head}>
            <Avatar athlete={x} size={64} />
            <ThemedText type="smallBold" style={styles.center} numberOfLines={2}>
              {x.first_name} {x.last_name}
            </ThemedText>
            <ThemedText type="footnote" themeColor="textSecondary">
              {x.nation}
            </ThemedText>
          </View>
        ))}
      </View>
      <View style={[styles.table, ...panel]}>
        {rows.map((r, i) => {
          const x = va[r.key];
          const y = vb[r.key];
          const better = x === y ? null : (r.lowerBetter ? x < y : x > y) ? 0 : 1;
          const cell = (v: number, side: 0 | 1) => (
            <View
              style={[styles.cell, better === side && { backgroundColor: theme.accent }]}
              accessibilityLabel={`${r.label} ${side === 0 ? a.last_name : b.last_name}: ${v}${better === side ? `, ${t.better}` : ''}`}>
              <ThemedText type="smallBold" style={better === side ? { color: theme.onAccent } : undefined}>
                {v}
              </ThemedText>
            </View>
          );
          return (
            <View key={r.key} style={[styles.row, i > 0 && { borderTopColor: theme.backgroundSelected, borderTopWidth: StyleSheet.hairlineWidth }]}>
              {cell(x, 0)}
              <ThemedText type="footnote" themeColor="textSecondary" style={styles.label}>
                {r.label}
              </ThemedText>
              {cell(y, 1)}
            </View>
          );
        })}
      </View>
      {canTake && (
        <View style={styles.heads}>
          {[a, b].map((x) => {
            const inTeam = lineup.some((l) => l.id === x.id);
            const reason = inTeam ? t.inTeam : blockReason(lineup, x, team.budget);
            return (
              <View key={x.id} style={styles.head}>
                <Button label={t.take} onPress={() => take(x)} disabled={reason !== null} />
                {reason && (
                  <ThemedText type="footnote" themeColor="textSecondary" style={styles.center}>
                    {reason}
                  </ThemedText>
                )}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heads: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  head: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  center: {
    textAlign: 'center',
  },
  table: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  cell: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    width: 110,
    textAlign: 'center',
  },
});

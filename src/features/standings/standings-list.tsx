import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear } from '@/components/appear';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import type { StandingRow } from './api';

interface StandingsListProps {
  rows: StandingRow[];
  myTeamId: number | null;
  /** Label next to the first team, e.g. "Re della giornata". */
  king?: string;
  /** Extra control at the end of a row (e.g. "Togli" for the league admin). */
  action?: (row: StandingRow) => ReactNode;
}

export function StandingsList({ rows, myTeamId, king, action }: StandingsListProps) {
  const theme = useTheme();
  return (
    <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
      {rows.map((row, index) => {
        const mine = row.team_id === myTeamId;
        return (
          <Appear
            key={row.team_id}
            index={index}
            style={[
              styles.row,
              index < rows.length - 1 && { borderBottomColor: theme.backgroundSelected, borderBottomWidth: StyleSheet.hairlineWidth },
              mine && { backgroundColor: theme.backgroundSelected },
            ]}>
            <ThemedText type="smallBold" style={styles.rank}>
              {row.rank}
            </ThemedText>
            <View style={styles.flex}>
              <ThemedText type={mine ? 'smallBold' : 'small'} numberOfLines={1}>
                {row.team_name}
              </ThemedText>
              {(mine || (king && row.rank === 1)) && (
                <ThemedText type="small" themeColor="textSecondary">
                  {[king && row.rank === 1 ? `👑 ${king}` : null, mine ? strings.standings.you : null]
                    .filter(Boolean)
                    .join(' · ')}
                </ThemedText>
              )}
            </View>
            <ThemedText type="smallBold">{strings.standings.points(row.points)}</ThemedText>
            {action?.(row)}
          </Appear>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 48,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  rank: {
    width: 28,
    textAlign: 'right',
  },
  flex: {
    flex: 1,
  },
});

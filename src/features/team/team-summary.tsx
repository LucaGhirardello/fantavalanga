import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ListedAthlete } from '@/features/athletes/filter';
import { useTheme } from '@/hooks/use-theme';

import { BUDGET, PER_GENDER, summarizeLineup } from './rules';

/** Credits spent out of 100, with a bar that fills up as athletes are added. */
export function BudgetBar({ lineup, barOnly }: { lineup: ListedAthlete[]; barOnly?: boolean }) {
  const theme = useTheme();
  const { spent, remaining } = summarizeLineup(lineup);
  const over = spent > BUDGET;
  return (
    <View style={styles.budget}>
      {!barOnly && <View style={styles.budgetRow}>
        <ThemedText type="smallBold" style={over ? { color: theme.danger } : undefined}>
          {strings.team.budget(spent, BUDGET)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {strings.team.remaining(remaining)}
        </ThemedText>
      </View>}
      <View style={[styles.bar, { backgroundColor: theme.backgroundSelected }]}>
        <View
          style={[
            styles.barFill,
            { width: `${Math.min(100, (spent / BUDGET) * 100)}%`, backgroundColor: over ? theme.danger : theme.accent },
          ]}
        />
      </View>
    </View>
  );
}

const initials = (a: ListedAthlete) => `${a.first_name[0] ?? ''}${a.last_name[0] ?? ''}`.toUpperCase();

/**
 * Six slots, 3 men and 3 women, that fill up as athletes are picked.
 * The circle is a placeholder for a future athlete photo.
 */
export function LineupSlots({ lineup, onRemove }: { lineup: ListedAthlete[]; onRemove?: (id: number) => void }) {
  const theme = useTheme();
  const slotsFor = (gender: 'M' | 'F') => {
    const picked = lineup.filter((a) => a.gender === gender);
    return Array.from({ length: PER_GENDER }, (_, i) => picked[i] ?? null);
  };

  const slot = (athlete: ListedAthlete | null, gender: 'M' | 'F', key: string) => (
    <Pressable
      key={key}
      disabled={!athlete || !onRemove}
      onPress={() => athlete && onRemove?.(athlete.id)}
      accessibilityLabel={athlete ? `${athlete.first_name} ${athlete.last_name}` : strings.team.emptySlot(gender)}
      style={styles.slot}>
      {athlete ? (
        <View style={[styles.avatar, { backgroundColor: theme.accent }]}>
          <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
            {initials(athlete)}
          </ThemedText>
        </View>
      ) : (
        <View style={[styles.avatar, styles.empty, { borderColor: theme.textSecondary }]}>
          <Ionicons name={gender === 'M' ? 'man-outline' : 'woman-outline'} size={20} color={theme.textSecondary} />
        </View>
      )}
      <ThemedText type="small" numberOfLines={1} themeColor={athlete ? 'text' : 'textSecondary'} style={styles.slotLabel}>
        {athlete ? athlete.last_name : gender === 'M' ? strings.athletes.man : strings.athletes.woman}
      </ThemedText>
    </Pressable>
  );

  return (
    <View style={styles.slots}>
      <View style={styles.group}>{slotsFor('M').map((a, i) => slot(a, 'M', `M${i}`))}</View>
      <View style={[styles.divider, { backgroundColor: theme.backgroundSelected }]} />
      <View style={styles.group}>{slotsFor('F').map((a, i) => slot(a, 'F', `F${i}`))}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  budget: {
    gap: Spacing.two,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  slots: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  group: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: 'stretch',
    marginHorizontal: Spacing.one,
  },
  // Slots share the available width, so six of them fit on a phone.
  slot: {
    flex: 1,
    minWidth: 0,
    maxWidth: 72,
    alignItems: 'center',
    gap: Spacing.one,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  slotLabel: {
    fontSize: 11,
    lineHeight: 14,
    maxWidth: '100%',
  },
});

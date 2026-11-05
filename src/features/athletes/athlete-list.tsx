import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { strings } from '@/constants/strings';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import {
  DISCIPLINES,
  filterAthletes,
  nationsOf,
  NO_FILTERS,
  PRICE_RANGES,
  type AthleteFilters,
  type GenderFilter,
  type ListedAthlete,
} from '@/features/athletes/filter';
import { useAthletes } from '@/features/athletes/use-athletes';
import { useTheme } from '@/hooks/use-theme';

const GENDERS: { value: GenderFilter; label: string }[] = [
  { value: 'all', label: strings.athletes.all },
  { value: 'M', label: strings.athletes.men },
  { value: 'F', label: strings.athletes.women },
];

interface AthleteListProps {
  /** Fixed above the list, always visible while scrolling (e.g. the team budget while picking). */
  header?: ReactNode;
  /** Extra control at the end of each row (e.g. an "add" button). */
  action?: (athlete: ListedAthlete) => ReactNode;
  /** Only athletes for which this is true are listed (e.g. the ones that can be bought). */
  available?: (athlete: ListedAthlete) => boolean;
  /** Line under the filters (e.g. why some athletes are not listed). */
  note?: string;
  /** Text when no athlete is listed (default: no athlete with these filters). */
  emptyText?: string;
}

/** The price list with search and filters, used by the athlete picker. */
export function AthleteList({ header, action, available, note, emptyText }: AthleteListProps) {
  const theme = useTheme();
  const { athletes, status, reload } = useAthletes();
  const [filters, setFilters] = useState<AthleteFilters>(NO_FILTERS);
  const set = (patch: Partial<AthleteFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const visible = useMemo(
    () => filterAthletes(athletes, filters).filter((a) => !available || available(a)),
    [athletes, filters, available],
  );
  const nations = useMemo(() => nationsOf(athletes), [athletes]);

  if (status === 'loading' && athletes.length === 0) {
    return (
      <ThemedView style={styles.center}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (status === 'error') {
    return (
      <ThemedView style={[styles.center, styles.gap]}>
        <ThemedText>{strings.athletes.loadError}</ThemedText>
        <Button label={strings.athletes.retry} onPress={reload} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      {header && (
        <View style={[styles.fixedHeader, { borderBottomColor: theme.backgroundSelected }]}>
          <View style={styles.fixedHeaderContent}>{header}</View>
        </View>
      )}
      <FlatList
        data={visible}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.gap}>
            <TextInput
              value={filters.search}
              onChangeText={(search) => set({ search })}
              placeholder={strings.athletes.searchPlaceholder}
              placeholderTextColor={theme.textSecondary}
              autoCorrect={false}
              style={[styles.search, { backgroundColor: theme.backgroundElement, color: theme.text }]}
            />
            <ChipRow>
              {GENDERS.map((g) => (
                <Chip key={g.value} label={g.label} selected={filters.gender === g.value} onPress={() => set({ gender: g.value })} />
              ))}
            </ChipRow>
            <ChipRow>
              {DISCIPLINES.map((d) => (
                <Chip
                  key={d}
                  label={strings.disciplines[d]}
                  selected={filters.discipline === d}
                  onPress={() => set({ discipline: filters.discipline === d ? null : d })}
                />
              ))}
            </ChipRow>
            <ChipRow>
              {PRICE_RANGES.map((p) => (
                <Chip
                  key={p}
                  label={strings.athletes.priceRanges[p]}
                  selected={filters.priceRange === p}
                  onPress={() => set({ priceRange: p })}
                />
              ))}
            </ChipRow>
            <ChipRow>
              <Chip label={strings.athletes.allNations} selected={filters.nation === null} onPress={() => set({ nation: null })} />
              {nations.map((n) => (
                <Chip key={n} label={n} selected={filters.nation === n} onPress={() => set({ nation: n })} />
              ))}
            </ChipRow>
            <ThemedText type="small" themeColor="textSecondary">
              {strings.athletes.count(visible.length)}
              {note ? ` · ${note}` : ''}
            </ThemedText>
          </View>
        }
        ListEmptyComponent={<ThemedText themeColor="textSecondary">{emptyText ?? strings.athletes.empty}</ThemedText>}
        renderItem={({ item }) => <AthleteRow athlete={item} trailing={action?.(item)} />}
        ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.backgroundElement }]} />}
      />
    </ThemedView>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

/** One athlete with nation, disciplines and price; `trailing` adds controls on the right. */
export function AthleteRow({ athlete, trailing }: { athlete: ListedAthlete; trailing?: ReactNode }) {
  const theme = useTheme();
  const disciplines = athlete.disciplines
    .map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d)
    .join(', ');
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <ThemedText type="smallBold">
          {athlete.first_name} {athlete.last_name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {athlete.nation}
          {disciplines ? ` · ${disciplines}` : ''}
        </ThemedText>
      </View>
      <View style={[styles.price, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="smallBold">{athlete.price}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.priceUnit}>
          {strings.athletes.credits}
        </ThemedText>
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  fixedHeader: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fixedHeaderContent: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.three,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  gap: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
  },
  search: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  chipRow: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    gap: Spacing.three,
  },
  rowText: {
    flex: 1,
  },
  // Fixed width so price boxes line up from row to row.
  price: {
    width: 64,
    alignItems: 'center',
    borderRadius: 10,
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two,
  },
  priceUnit: {
    fontSize: 11,
    lineHeight: 14,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
});

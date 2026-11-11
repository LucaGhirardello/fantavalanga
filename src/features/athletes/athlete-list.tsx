import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { pixelStyles } from '@/components/pixel';
import { PressableScale } from '@/components/pressable-scale';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import {
  filterAthletes,
  NO_FILTERS,
  QUICK_FILTERS,
  SORT_ORDERS,
  type AthleteFilters,
  type AthleteStats,
  type GenderFilter,
  type ListedAthlete,
  type QuickFilter,
} from '@/features/athletes/filter';
import { useSeasonStats } from '@/features/athletes/stats';
import { useAthletes } from '@/features/athletes/use-athletes';
import { addBlock, maxAffordablePrice, PER_GENDER, summarizeLineup } from '@/features/team/rules';
import { Avatar, Price } from '@/features/team/team-builder';
import { useTheme } from '@/hooks/use-theme';

const t = strings.athletes;
const PAGE = 40;

interface PickerProps {
  /** When picking a team: the athletes chosen so far, with "+" and "✓" on each row. */
  lineup?: ListedAthlete[];
  editable?: boolean;
  onAdd?: (athlete: ListedAthlete) => void;
  onRemove?: (id: number) => void;
}

/**
 * The price list (A3): men/women switch, quick filters, sort order and a search
 * that forgives typos. While picking a team, athletes that cannot be bought stay
 * visible but faded, with the reason. "Confronta" picks two athletes to compare (A6).
 */
export function AthletePicker({ lineup, editable = false, onAdd, onRemove }: PickerProps) {
  const theme = useTheme();
  const { athletes, status, reload } = useAthletes();
  const { stats } = useSeasonStats();
  // Start on the gender that still has empty slots.
  const startGender: GenderFilter = lineup && lineup.filter((a) => a.gender === 'F').length >= PER_GENDER ? 'M' : 'F';
  const [filters, setFilters] = useState<AthleteFilters>({ ...NO_FILTERS, gender: startGender });
  const [shown, setShown] = useState(PAGE);
  const [compare, setCompare] = useState<number[] | null>(null);
  const set = (patch: Partial<AthleteFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setShown(PAGE);
  };
  const toggleQuick = (q: QuickFilter) => set({ quick: filters.quick.includes(q) ? filters.quick.filter((x) => x !== q) : [...filters.quick, q] });

  const visible = useMemo(() => filterAthletes(athletes, filters, stats), [athletes, filters, stats]);

  if (status === 'loading' && athletes.length === 0) {
    return (
      <View style={styles.center}>
        <Snowball />
      </View>
    );
  }
  if (status === 'error') {
    return (
      <View style={styles.block}>
        <ThemedText>{t.loadError}</ThemedText>
        <Button label={t.retry} onPress={reload} />
      </View>
    );
  }

  const onRow = (a: ListedAthlete) => {
    if (!compare) return router.push({ pathname: '/athlete', params: { id: String(a.id) } });
    const next = compare.includes(a.id) ? compare.filter((x) => x !== a.id) : [...compare, a.id];
    if (next.length === 2) {
      setCompare(null);
      router.push({ pathname: '/compare', params: { a: String(next[0]), b: String(next[1]) } });
    } else setCompare(next);
  };

  return (
    <View style={styles.block}>
      <View style={[styles.search, { backgroundColor: theme.backgroundElement }]}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          value={filters.search}
          onChangeText={(search) => set({ search })}
          placeholder={t.searchPlaceholder}
          placeholderTextColor={theme.textSecondary}
          autoCorrect={false}
          accessibilityLabel={t.searchPlaceholder}
          style={[styles.searchInput, { color: theme.text }]}
        />
      </View>

      <View accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: theme.backgroundSelected }]}>
        {(['F', 'M'] as const).map((g) => {
          const on = filters.gender === g;
          return (
            <PressableScale
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => set({ gender: g })}
              style={[styles.segment, on && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type={on ? 'smallBold' : 'small'}>{g === 'F' ? t.women : t.men}</ThemedText>
            </PressableScale>
          );
        })}
      </View>

      <ChipRow>
        {QUICK_FILTERS.map((q) => (
          <Chip key={q} label={t.quick[q]} selected={filters.quick.includes(q)} onPress={() => toggleQuick(q)} />
        ))}
      </ChipRow>
      <ChipRow>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.sortLabel}>
          {t.sortBy}
        </ThemedText>
        {SORT_ORDERS.map((s) => (
          <Chip key={s} label={t.sort[s]} selected={filters.sort === s} onPress={() => set({ sort: s })} />
        ))}
      </ChipRow>

      <View style={styles.countRow}>
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.flex}>
          {compare ? t.compareHint(compare.length) : t.count(visible.length)}
        </ThemedText>
        <Chip label={compare ? t.compareCancel : t.compare} selected={!!compare} onPress={() => setCompare(compare ? null : [])} />
      </View>

      <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
        {visible.length === 0 && (
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {t.empty}
          </ThemedText>
        )}
        {visible.slice(0, shown).map((a, i) => (
          <Appear key={a.id} index={i}>
            <AthleteRow
              athlete={a}
              stats={stats.get(a.id)}
              lineup={lineup}
              editable={editable}
              comparing={compare?.includes(a.id) ?? false}
              separator={i > 0}
              onPress={() => onRow(a)}
              onAdd={onAdd}
              onRemove={onRemove}
            />
          </Appear>
        ))}
      </View>
      {visible.length > shown && <Button label={t.more(visible.length - shown)} variant="secondary" onPress={() => setShown((n) => n + PAGE)} />}
    </View>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
      {children}
    </ScrollView>
  );
}

/** Why an athlete cannot be bought now, in words ("Ti mancano 4 crediti"), or null. */
export function blockReason(lineup: ListedAthlete[], athlete: ListedAthlete): string | null {
  const block = addBlock(lineup, athlete);
  if (block === 'already') return null;
  if (block === 'full') return strings.team.reasons.full;
  if (block === 'gender_full') return strings.team.reasons.genderFull(athlete.gender);
  const remaining = summarizeLineup(lineup).remaining;
  if (block === 'over_budget') return strings.team.reasons.missing(athlete.price - remaining);
  // Enough credits for this one, but not for filling the other empty slots too.
  const max = maxAffordablePrice(lineup);
  if (max !== null && athlete.price > max) return strings.team.reasons.missing(athlete.price - max);
  return null;
}

interface RowProps {
  athlete: ListedAthlete;
  stats?: AthleteStats;
  lineup?: ListedAthlete[];
  editable: boolean;
  comparing: boolean;
  separator: boolean;
  onPress: () => void;
  onAdd?: (athlete: ListedAthlete) => void;
  onRemove?: (id: number) => void;
}

/** One athlete: flag or photo, nation and disciplines, season points, price, "+". */
export function AthleteRow({ athlete, stats, lineup, editable, comparing, separator, onPress, onAdd, onRemove }: RowProps) {
  const theme = useTheme();
  const picked = lineup?.some((a) => a.id === athlete.id) ?? false;
  const reason = lineup && !picked ? blockReason(lineup, athlete) : null;
  const disciplines = athlete.disciplines.map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d).join(', ');
  const info = stats ? t.statsLine(stats.points, stats.form) : disciplines;
  return (
    <View
      style={[
        styles.row,
        separator && { borderTopColor: theme.backgroundSelected, borderTopWidth: StyleSheet.hairlineWidth },
        picked && { backgroundColor: theme.backgroundSelected },
        comparing && { backgroundColor: theme.backgroundSelected },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${athlete.first_name} ${athlete.last_name}, ${athlete.nation}, ${athlete.price} ${strings.athletes.credits}`}
        onPress={onPress}
        style={[styles.rowLink, reason !== null && styles.faded]}>
        <Avatar athlete={athlete} />
        <View style={styles.flex}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {athlete.first_name} {athlete.last_name}
          </ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
            {athlete.nation} · {reason ?? info}
          </ThemedText>
        </View>
        <Price value={athlete.price} />
      </Pressable>
      {comparing && <Ionicons name="git-compare" size={20} color={theme.accent} />}
      {lineup && editable && (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={picked ? `${strings.team.builder.remove} ${athlete.last_name}` : `${strings.team.pick.add} ${athlete.last_name}`}
          accessibilityState={{ disabled: reason !== null, selected: picked }}
          disabled={reason !== null}
          hitSlop={8}
          onPress={() => (picked ? onRemove?.(athlete.id) : onAdd?.(athlete))}
          style={[
            styles.plus,
            { borderColor: theme.accent, shadowColor: theme.accent, backgroundColor: picked ? theme.accent : theme.backgroundElement },
            reason !== null && styles.faded,
          ]}>
          <ThemedText style={[pixelStyles.font, styles.plusText, { color: picked ? theme.onAccent : theme.accent }]}>{picked ? '✓' : '+'}</ThemedText>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.three,
  },
  center: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    borderRadius: Radius.small + 2,
    paddingHorizontal: Spacing.three - 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 17,
    minHeight: MinTouch,
  },
  segments: {
    flexDirection: 'row',
    padding: Spacing.half,
    borderRadius: Radius.small,
  },
  segment: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small - 2,
  },
  chipRow: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  sortLabel: {
    marginRight: Spacing.one,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  list: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  empty: {
    padding: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingRight: Spacing.three,
  },
  rowLink: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingLeft: Spacing.three,
    minWidth: 0,
    minHeight: 56,
  },
  faded: {
    opacity: 0.45,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  plus: {
    width: 30,
    height: 30,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 0,
  },
  plusText: {
    fontSize: 12,
    lineHeight: 14,
  },
});

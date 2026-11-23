import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { usePanelStyle } from '@/components/panel';
import { Appear } from '@/components/appear';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { MinTouch, Radius, Spacing } from '@/constants/theme';
import {
  filterAthletes,
  NO_FILTERS,
  QUICK_FILTERS,
  type AthleteFilters,
  type AthleteStats,
  type GenderFilter,
  type ListedAthlete,
  type QuickFilter,
} from '@/features/athletes/filter';
import { useSeasonStats } from '@/features/athletes/stats';
import { useAthletes } from '@/features/athletes/use-athletes';
import { addBlock, BUDGET, maxAffordablePrice, PER_GENDER, summarizeLineup } from '@/features/team/rules';
import { useTeam } from '@/features/team/team-context';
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
  /** Only this gender, without the women/men switch (the two pages of the team editor). */
  gender?: 'F' | 'M';
  /** Shown under the filters, above the list. */
  extra?: React.ReactNode;
  /** Beside the search field, same size (P5, 23/11: «Scegli una squadra casuale»). */
  searchSide?: React.ReactNode;
}

/**
 * The price list (A3): men/women switch, quick filters and a search (always by price, most expensive first)
 * that forgives typos. While picking a team, athletes that cannot be bought stay
 * visible but faded, with the reason. A tap on a row opens the athlete card ("Confronta" removed
 * by Luca on 16/11: it took space and confused).
 */
export function AthletePicker({ lineup, editable = false, onAdd, onRemove, gender, extra, searchSide }: PickerProps) {
  const theme = useTheme();
  const panel = usePanelStyle();
  const { athletes, status, reload } = useAthletes();
  const { stats } = useSeasonStats();
  // Start on the gender that still has empty slots.
  const startGender: GenderFilter = gender ?? (lineup && lineup.filter((a) => a.gender === 'F').length >= PER_GENDER ? 'M' : 'F');
  const [filters, setFilters] = useState<AthleteFilters>({ ...NO_FILTERS, gender: startGender });
  const [shown, setShown] = useState(PAGE);
  const set = (patch: Partial<AthleteFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setShown(PAGE);
  };
  const toggleQuick = (q: QuickFilter) => set({ quick: filters.quick.includes(q) ? filters.quick.filter((x) => x !== q) : [...filters.quick, q] });

  // While picking a team, the athletes already chosen stay pinned at the top of the list
  // (Luca, 21/11), whatever the search or the filters; the list below shows the others.
  const pinned = useMemo(() => (lineup ?? []).filter((a) => a.gender === filters.gender), [lineup, filters.gender]);
  const visible = useMemo(() => {
    const all = filterAthletes(athletes, filters, stats);
    const ids = new Set(pinned.map((a) => a.id));
    return all.filter((a) => !ids.has(a.id));
  }, [athletes, filters, stats, pinned]);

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
    router.push({ pathname: '/athlete', params: { id: String(a.id) } });
  };

  return (
    <View style={styles.block}>
      <View style={styles.searchRow}>
      <View style={[styles.search, styles.flex, { backgroundColor: theme.backgroundElement }]}>
        <Ionicons name="search" size={18} color={theme.textSecondary} />
        <TextInput
          value={filters.search}
          onChangeText={(search) => set({ search })}
          placeholder={t.searchPlaceholder}
          placeholderTextColor={theme.textSecondary}
          autoCorrect={false}
          accessibilityLabel={t.searchPlaceholder}
          style={[styles.searchInput, searchSide ? styles.searchInputSmall : null, { color: theme.text }]}
        />
      </View>
      {searchSide}
      </View>

      {!gender && (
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
      )}

      <ChipRow>
        {QUICK_FILTERS.map((q) => (
          <Chip key={q} label={t.quick[q]} selected={filters.quick.includes(q)} onPress={() => toggleQuick(q)} />
        ))}
      </ChipRow>

      {extra}

      {pinned.length > 0 && (
        <View style={styles.block}>
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.sectionTitle}>
            {t.pinned(pinned.length, PER_GENDER).toUpperCase()}
          </ThemedText>
          <View style={[styles.list, ...panel]}>
            {pinned.map((a, i) => (
              <AthleteRow
                key={a.id}
                athlete={a}
                stats={stats.get(a.id)}
                lineup={lineup}
                editable={editable}
                separator={i > 0}
                onPress={() => onRow(a)}
                onAdd={onAdd}
                onRemove={onRemove}
              />
            ))}
          </View>
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.sectionTitle}>
            {(filters.gender === 'F' ? t.allWomen : t.allMen).toUpperCase()}
          </ThemedText>
        </View>
      )}

      {/* No "N atleti" while picking a team (Luca, 18/11): more athletes on screen. */}
      {!gender && (
        <ThemedText type="footnote" themeColor="textSecondary">
          {t.count(visible.length)}
        </ThemedText>
      )}

      <View style={[styles.list, ...panel]}>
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
export function blockReason(lineup: ListedAthlete[], athlete: ListedAthlete, budget = BUDGET): string | null {
  const block = addBlock(lineup, athlete, budget);
  if (block === 'already') return null;
  if (block === 'full') return strings.team.reasons.full;
  if (block === 'gender_full') return strings.team.reasons.genderFull(athlete.gender);
  const remaining = summarizeLineup(lineup, budget).remaining;
  if (block === 'over_budget') return strings.team.reasons.missing(athlete.price - remaining);
  // Enough credits for this one, but not for filling the other empty slots too.
  const max = maxAffordablePrice(lineup, budget);
  if (max !== null && athlete.price > max) return strings.team.reasons.missing(athlete.price - max);
  return null;
}

interface RowProps {
  athlete: ListedAthlete;
  stats?: AthleteStats;
  lineup?: ListedAthlete[];
  editable: boolean;
  separator: boolean;
  onPress: () => void;
  onAdd?: (athlete: ListedAthlete) => void;
  onRemove?: (id: number) => void;
}

/** One athlete: flag or photo, nation and disciplines, season points, price, "+". */
export function AthleteRow({ athlete, stats, lineup, editable, separator, onPress, onAdd, onRemove }: RowProps) {
  const theme = useTheme();
  const picked = lineup?.some((a) => a.id === athlete.id) ?? false;
  const { budget } = useTeam();
  const reason = lineup && !picked ? blockReason(lineup, athlete, budget) : null;
  const disciplines = athlete.disciplines.map((d) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d).join(', ');
  const info = stats ? t.statsLine(stats.points, stats.form) : disciplines;
  return (
    <View
      style={[
        styles.row,
        separator && { borderTopColor: theme.backgroundSelected, borderTopWidth: StyleSheet.hairlineWidth },
        picked && { backgroundColor: theme.backgroundSelected },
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
      {lineup && editable && (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={picked ? `${strings.team.builder.remove} ${athlete.last_name}` : `${strings.team.pick.add} ${athlete.last_name}`}
          accessibilityState={{ disabled: reason !== null, selected: picked }}
          disabled={reason !== null}
          hitSlop={8}
          onPress={() => (picked ? onRemove?.(athlete.id) : onAdd?.(athlete))}
          style={[styles.plus, { borderColor: theme.accent }, reason !== null && styles.faded]}>
          {/* P6 (prova del 23/11): a chosen athlete shows a snowflake (the game's money), same
              thin style as the "+", instead of a crooked check mark in another font. */}
          <Ionicons name={picked ? 'snow' : 'add'} size={picked ? 19 : 22} color={theme.accent} />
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
  searchRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: MinTouch,
    borderRadius: Radius.small + 2,
    paddingHorizontal: Spacing.three - 4,
  },
  sectionTitle: {
    letterSpacing: 0.4,
    paddingHorizontal: Spacing.two,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    width: '100%',
    fontSize: 17,
    minHeight: MinTouch,
  },
  // Beside "Scegli una squadra casuale" on narrow phones: "Cerca un atleta" still fits.
  searchInputSmall: {
    fontSize: 15,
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
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

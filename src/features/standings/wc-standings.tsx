import { dateLocale } from '@/i18n/locale';
// The official World Cup standings (Luca, 23/11): women and men, overall and the four
// disciplines, as FIS publishes them (copied by the FIS import, which also checks them
// against our own results). Replaces the old "Classifica atleti".

import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { usePanelStyle } from '@/components/panel';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { Snowball } from '@/components/snowball';
import { ThemedText } from '@/components/themed-text';
import { WIDE_FLAGS } from '@/constants/flags.generated';
import { strings } from '@/constants/strings';
import { EmptyState, SnowcatScene } from '@/features/empty/empty-states';
import { Radius, Spacing } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useTheme } from '@/hooks/use-theme';
import { selectionHaptic } from '@/lib/haptics';
import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

const t = strings.worldCup;

export type WcDiscipline = 'ALL' | 'DH' | 'SG' | 'GS' | 'SL';
const DISCIPLINES: WcDiscipline[] = ['ALL', 'DH', 'SG', 'GS', 'SL'];
type Row = Pick<
  Database['public']['Tables']['wc_standings']['Row'],
  'rank' | 'points' | 'athlete_id' | 'first_name' | 'last_name' | 'nation' | 'fis_competitor_id' | 'updated_at'
>;

/** The latest season's standing of one gender and discipline (at most 100 rows). */
export async function loadWcStandings(gender: 'M' | 'F', discipline: WcDiscipline): Promise<Row[]> {
  const latest = must(await supabase.from('wc_standings').select('season').order('season', { ascending: false }).limit(1), 'read World Cup season');
  if (latest.length === 0) return [];
  return must(
    await supabase
      .from('wc_standings')
      .select('rank, points, athlete_id, first_name, last_name, nation, fis_competitor_id, updated_at')
      .eq('season', latest[0].season)
      .eq('gender', gender)
      .eq('discipline', discipline)
      .order('rank')
      .order('last_name')
      .range(0, 99),
    'read World Cup standings',
  );
}

const updatedLabel = (iso: string) =>
  new Date(iso).toLocaleString(dateLocale(), { timeZone: 'Europe/Rome', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function WorldCupStandings() {
  const theme = useTheme();
  const panel = usePanelStyle();
  const [gender, setGender] = useState<'F' | 'M'>('F');
  const [discipline, setDiscipline] = useState<WcDiscipline>('ALL');
  const load = useCallback(() => loadWcStandings(gender, discipline), [gender, discipline]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  const updated = data && data.length > 0 ? data.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), data[0].updated_at) : null;

  return (
    <View style={styles.block}>
      <View accessibilityRole="radiogroup" style={[styles.segments, { backgroundColor: theme.backgroundSelected }]}>
        {(['F', 'M'] as const).map((g) => {
          const on = gender === g;
          return (
            <PressableScale
              key={g}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                selectionHaptic();
                setGender(g);
              }}
              style={[styles.segment, on && { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type={on ? 'smallBold' : 'small'}>{g === 'F' ? t.women : t.men}</ThemedText>
            </PressableScale>
          );
        })}
      </View>
      <View accessibilityRole="tablist" style={styles.wrap}>
        {DISCIPLINES.map((d) => (
          <Chip
            key={d}
            label={t.disciplines[d]}
            selected={discipline === d}
            onPress={() => {
              selectionHaptic();
              setDiscipline(d);
            }}
          />
        ))}
      </View>

      {error ? (
        <View style={styles.block}>
          <ThemedText>{t.loadError}</ThemedText>
          <Button label={strings.athletes.retry} variant="secondary" onPress={reload} />
        </View>
      ) : !data ? (
        <View style={styles.center}>
          <Snowball />
        </View>
      ) : data.length === 0 ? (
        // The same snowcat as the other empty standings (Luca, 24/11).
        <EmptyState scene={<SnowcatScene />} title={strings.empty.noPointsTitle} text={strings.empty.noPointsText} />
      ) : (
        <View style={[styles.panel, ...panel]}>
          {data.map((row) => (
            <Pressable
              key={row.fis_competitor_id}
              disabled={row.athlete_id === null}
              accessibilityRole={row.athlete_id === null ? undefined : 'button'}
              onPress={() => row.athlete_id !== null && router.push({ pathname: '/athlete', params: { id: String(row.athlete_id) } })}
              style={({ pressed }) => [styles.row, { borderBottomColor: theme.backgroundSelected }, pressed && styles.pressed]}>
              <ThemedText type="smallBold" style={styles.rank}>
                {row.rank}
              </ThemedText>
              {WIDE_FLAGS[row.nation] ? <Image source={WIDE_FLAGS[row.nation]} style={styles.flag} contentFit="cover" /> : <View style={styles.flag} />}
              <ThemedText type="small" numberOfLines={1} style={styles.flex}>
                {row.first_name} <ThemedText type="smallBold">{row.last_name}</ThemedText>
              </ThemedText>
              <ThemedText type="smallBold">{row.points}</ThemedText>
            </Pressable>
          ))}
        </View>
      )}
      {updated && (
        <ThemedText type="footnote" themeColor="textSecondary">
          {t.source(updatedLabel(updated))}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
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
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  center: {
    alignItems: 'center',
    padding: Spacing.four,
  },
  panel: {
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.7,
  },
  rank: {
    width: 30,
    textAlign: 'right',
  },
  flag: {
    width: 22,
    height: 15,
    borderRadius: 2,
  },
  flex: {
    flex: 1,
  },
});

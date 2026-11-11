import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAthletes } from '@/features/athletes/use-athletes';
import { useAsync } from '@/hooks/use-async';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';

import { lineupProblems } from './rules';

export interface PresetTeam {
  id: number;
  name: string;
  athlete_ids: number[];
  captain_id: number | null;
  active: boolean;
  sort: number;
}

/** Ready-made teams of the current season (A5); empty before the migration is applied. */
export async function loadPresetTeams(includeInactive = false): Promise<PresetTeam[]> {
  const season = await fetchCurrentSeason();
  let query = supabase.from('preset_teams').select('id, name, athlete_ids, captain_id, active, sort').eq('season', season);
  if (!includeInactive) query = query.eq('active', true);
  const { data, error } = await query.order('sort').order('id');
  if (error) return [];
  return data;
}

/** "Copy a ready-made team": only the ones still valid with today's prices are offered. */
export function PresetTeams({ onPick }: { onPick: (athleteIds: number[]) => void }) {
  const load = useCallback(() => loadPresetTeams(), []);
  const { data } = useAsync(load);
  const { athletes } = useAthletes();
  const byId = new Map(athletes.map((a) => [a.id, a]));
  const usable = (data ?? []).filter((p) => {
    const lineup = p.athlete_ids.flatMap((id) => byId.get(id) ?? []);
    return lineup.length === 6 && lineupProblems(lineup, lineup[0].id).length === 0;
  });
  if (usable.length === 0) return null;
  return (
    <View style={styles.block}>
      <ThemedText type="footnote" themeColor="textSecondary">
        {strings.makeTeam.presets}
      </ThemedText>
      {usable.map((p) => (
        <Card key={p.id} onPress={() => onPick(p.athlete_ids)}>
          <ThemedText type="smallBold">{p.name}</ThemedText>
          <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={2}>
            {p.athlete_ids.map((id) => byId.get(id)?.last_name).filter(Boolean).join(' · ')}
          </ThemedText>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
  },
});

// X1 "Parziali dopo la prima manche" (Luca, 27/11/2026): for the leagues with the switch
// on (MongiLeague), a provisional standing between the end of the first run and the final
// points of a GS or SL of today. The database decides everything (switch, member, race,
// second-run order known): for every other league it returns nothing and nothing shows.

import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { StandingsList } from '@/features/standings/standings-list';
import { useAsync } from '@/hooks/use-async';
import { supabase } from '@/lib/supabase';

const t = strings.partials;
const romeToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

async function loadPartials(leagueId: number) {
  const { data: races } = await supabase
    .from('races')
    .select('id, discipline, gender, location, start_time')
    .eq('race_date', romeToday())
    .in('discipline', ['GS', 'SL'])
    .neq('status', 'cancelled')
    .order('start_time');
  for (const race of races ?? []) {
    const { data } = await supabase.rpc('classifica_parziale_lega', { p_league_id: leagueId, p_race_id: race.id });
    if (data && data.length > 0) return { race, rows: data };
  }
  return null;
}

export function LeaguePartials({ leagueId, myTeamId }: { leagueId: number; myTeamId: number | null }) {
  const load = useCallback(() => loadPartials(leagueId), [leagueId]);
  const { data, reload } = useAsync(load, { refreshOnFocus: true });
  // Read again every 2 minutes while the page is open (the import runs every 10 on race days).
  useEffect(() => {
    const id = setInterval(() => void reload(), 120_000);
    return () => clearInterval(id);
  }, [reload]);
  if (!data) return null;
  const { race, rows } = data;
  const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
  return (
    <View style={styles.block}>
      <ThemedText type="smallBold">{t.title(discipline, race.gender, race.location)}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {t.note}
      </ThemedText>
      <StandingsList
        rows={rows.map((r) => ({ team_id: r.team_id, team_name: r.team_name, points: r.points, rank: r.rank, rounds_won: 0, last_round_points: 0 }))}
        myTeamId={myTeamId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: Spacing.two,
  },
});

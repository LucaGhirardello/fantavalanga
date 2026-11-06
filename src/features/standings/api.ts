import type { Database } from '@/lib/database.types';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

import { playedMonths, playedRounds } from './periods';

export type StandingRow = Database['public']['Functions']['season_standings']['Returns'][number];
export type StandingKind = 'general' | 'round' | 'month' | 'worlds';

/** Played rounds and months of the current season (for the pickers). */
export async function loadPeriods() {
  const season = await fetchCurrentSeason();
  const rounds = must(await supabase.from('rounds').select('id, number, end_date').eq('season', season), 'read rounds');
  const races = must(
    await supabase.from('races').select('round_id').eq('status', 'completed').in('round_id', rounds.map((r) => r.id)),
    'read races',
  );
  const played = playedRounds(rounds, races.map((r) => ({ ...r, status: 'completed' })));
  return { rounds: played, months: playedMonths(played) };
}

export async function loadStandings(kind: StandingKind, ref: number | string | null): Promise<StandingRow[]> {
  switch (kind) {
    case 'general':
      return must(await supabase.rpc('season_standings'), 'read standings');
    case 'round':
      return must(
        await supabase.rpc('round_standings', ref === null ? {} : { p_round_number: Number(ref) }),
        'read standings',
      );
    case 'month':
      return must(await supabase.rpc('month_standings', ref === null ? {} : { p_month: String(ref) }), 'read standings');
    case 'worlds':
      return must(await supabase.rpc('worlds_standings'), 'read standings');
  }
}

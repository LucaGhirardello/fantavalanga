import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

type Fns = Database['public']['Functions'];
export type SuperLeagueRow = Fns['super_league_standings']['Returns'][number];
export type AthleteStandingRow = Fns['athlete_standings']['Returns'][number];

export async function loadSuperLeague(): Promise<SuperLeagueRow[]> {
  // The first 100 leagues (thousands of leagues possible at the launch).
  return must(await supabase.rpc('super_league_standings').order('rank').range(0, 99), 'read Super Lega');
}

export async function loadAthleteStandings(round: number | null): Promise<AthleteStandingRow[]> {
  return must(
    await supabase.rpc('athlete_standings', round === null ? {} : { p_round_number: round }),
    'read athlete standings',
  );
}

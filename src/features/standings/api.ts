import type { Database } from '@/lib/database.types';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

import { playedMonths, playedRounds } from './periods';

export type StandingRow = Database['public']['Functions']['season_standings']['Returns'][number];
export type StandingKind = 'general' | 'race' | 'round' | 'month' | 'worlds';

/** A race with points, for the race-by-race standings (Luca, 16/11: races, not weeks). */
export interface PlayedRace {
  id: number;
  number: number;
  race_date: string;
  location: string;
  discipline: string;
  gender: string;
  sfondo: string | null;
}

/** Played rounds and months of the current season (for the pickers). */
export async function loadPeriods() {
  const season = await fetchCurrentSeason();
  const rounds = must(await supabase.from('rounds').select('id, number, end_date').eq('season', season), 'read rounds');
  const races = must(
    await supabase.from('races').select('round_id').eq('status', 'completed').in('round_id', rounds.map((r) => r.id)),
    'read races',
  );
  const played = playedRounds(rounds, races.map((r) => ({ ...r, status: 'completed' })));
  // Completed races in season order, numbered 1, 2, 3… ("Gara 1", "Gara 2"…).
  const done = must(
    await supabase
      .from('races')
      .select('id, race_date, start_time, location, discipline, gender, sfondo')
      .eq('status', 'completed')
      .in('round_id', rounds.map((r) => r.id))
      .order('race_date')
      .order('start_time', { nullsFirst: false }),
    'read races',
  );
  const playedRaces: PlayedRace[] = done.map((r, i) => ({ ...r, number: i + 1 }));
  return { rounds: played, months: playedMonths(played), races: playedRaces };
}

export async function loadStandings(kind: StandingKind, ref: number | string | null): Promise<StandingRow[]> {
  switch (kind) {
    case 'general':
      return must(await supabase.rpc('season_standings'), 'read standings');
    case 'race':
      return ref === null ? [] : must(await supabase.rpc('race_standings', { p_race_id: Number(ref) }), 'read standings');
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

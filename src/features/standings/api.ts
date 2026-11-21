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

/** Rows shown: the top of the standings, plus your team wherever it is (L5: thousands of teams). */
export const TOP = 100;

/** The standings call of each kind (a new query each time: one for the top, one for your row). */
function query(kind: StandingKind, ref: number | string | null) {
  switch (kind) {
    case 'general':
      return supabase.rpc('season_standings');
    case 'race':
      return ref === null ? null : supabase.rpc('race_standings', { p_race_id: Number(ref) });
    case 'round':
      return supabase.rpc('round_standings', ref === null ? {} : { p_round_number: Number(ref) });
    case 'month':
      return supabase.rpc('month_standings', ref === null ? {} : { p_month: String(ref) });
    case 'worlds':
      return supabase.rpc('worlds_standings');
  }
}

/**
 * The first TOP teams and, if it is further down, your own row: never the whole list,
 * which with thousands of teams would weigh on every phone and on the free plan's traffic.
 */
export async function loadStandings(kind: StandingKind, ref: number | string | null, myTeamId: number | null = null): Promise<StandingRow[]> {
  const topQuery = query(kind, ref);
  if (!topQuery) return [];
  const mineQuery = myTeamId === null ? null : query(kind, ref);
  const [top, mine] = await Promise.all([
    topQuery.order('rank').order('team_id').range(0, TOP - 1),
    mineQuery ? mineQuery.eq('team_id', myTeamId!) : Promise.resolve(null),
  ]);
  const rows = must(top, 'read standings') as StandingRow[];
  const me = mine ? (must(mine, 'read standings') as StandingRow[]) : [];
  return me.length > 0 && !rows.some((r) => r.team_id === me[0].team_id) ? [...rows, me[0]] : rows;
}

/** Only your row of the general standings (the card on the Team tab), and whether there is any. */
export async function loadMyGeneralRow(myTeamId: number | null): Promise<{ mine: StandingRow | null; any: boolean }> {
  const [first, mine] = await Promise.all([
    supabase.rpc('season_standings').range(0, 0),
    myTeamId === null ? Promise.resolve(null) : supabase.rpc('season_standings').eq('team_id', myTeamId),
  ]);
  return { any: must(first, 'read standings').length > 0, mine: mine ? (must(mine, 'read standings')[0] ?? null) : null };
}

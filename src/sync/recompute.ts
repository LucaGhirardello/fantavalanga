// Recomputes athlete points per race and team points per round for a whole season,
// and saves them. Used by the hourly FIS import (service role) and by the admin
// panel ("Ricalcola i punti"), where RLS lets admins write the score tables.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { computeAthleteScores, computeTeamRounds, toAthleteScoreRows, type SeasonData } from '@/sync/season-scores';

type Db = SupabaseClient<Database>;

/** Data of a Supabase call, or an error naming what failed. */
export function must<T>(result: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data as NonNullable<T>;
}

// Supabase returns at most 1000 rows per request (API setting "max rows"):
// tables that grow during the season are read page by page.
const PAGE = 1000;

export async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  what: string,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const chunk = must(await page(from, from + PAGE - 1), what);
    rows.push(...chunk);
    if (chunk.length < PAGE) return rows;
  }
}

export async function recomputeSeasonScores(db: Db, season: string) {
  const rounds = must(await db.from('rounds').select('id, number').eq('season', season), 'read rounds');
  const roundIds = rounds.map((r) => r.id);
  const races = must(
    await db.from('races').select('id, round_id, race_date, discipline, country, is_finals, status').in('round_id', roundIds),
    'read races',
  );
  const raceIds = races.map((r) => r.id);
  const teams = await readAll(
    (from, to) => db.from('teams').select('id, first_round_id').eq('season', season).order('id').range(from, to),
    'read teams',
  );
  const teamIds = teams.map((t) => t.id);
  const data: SeasonData = {
    rounds,
    races,
    teams,
    results: await readAll(
      (from, to) =>
        db
          .from('race_results')
          .select('race_id, athlete_id, bib, rank, status, run1_rank, run2_rank, gap_to_winner_ms, injury_dnf')
          .in('race_id', raceIds)
          .order('race_id')
          .order('athlete_id')
          .range(from, to),
      'read results',
    ),
    athletes: await readAll(
      (from, to) => db.from('athletes').select('id, nation, had_wc_points_before').order('id').range(from, to),
      'read athletes',
    ),
    jury: await readAll(
      (from, to) =>
        db
          .from('jury_bonuses')
          .select('race_id, athlete_id, code, points, created_at')
          .in('race_id', raceIds)
          .order('id')
          .range(from, to),
      'read jury bonuses',
    ),
    members: await readAll(
      (from, to) =>
        db
          .from('team_members')
          .select('team_id, athlete_id, from_round, to_round')
          .in('team_id', teamIds)
          .order('id')
          .range(from, to),
      'read team members',
    ),
    teamRounds: await readAll(
      (from, to) =>
        db
          .from('team_rounds')
          .select('team_id, round_id, captain_id, vice_id')
          .in('team_id', teamIds)
          .order('team_id')
          .order('round_id')
          .range(from, to),
      'read team rounds',
    ),
  };

  const scores = computeAthleteScores(data);
  const rows = toAthleteScoreRows(scores).map((r) => ({ ...r, computed_at: new Date().toISOString() }));
  must(await db.from('athlete_race_scores').delete().in('race_id', raceIds), 'clear athlete scores');
  for (let i = 0; i < rows.length; i += PAGE) {
    must(await db.from('athlete_race_scores').insert(rows.slice(i, i + PAGE)), 'save athlete scores');
  }

  const teamRows = computeTeamRounds(data, scores);
  for (let i = 0; i < teamRows.length; i += PAGE) {
    must(
      await db.from('team_rounds').upsert(teamRows.slice(i, i + PAGE), { onConflict: 'team_id,round_id' }),
      'save team points',
    );
  }
  return { athleteScores: rows.length, teamRounds: teamRows.length };
}

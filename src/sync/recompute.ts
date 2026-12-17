// Recomputes athlete points per race and team points per round for a whole season,
// and saves them. Used by the hourly FIS import (service role) and by the admin
// panel ("Ricalcola i punti"), where RLS lets admins write the score tables.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { computeAthleteScores, computeTeamRounds, toAthleteScoreRows, type SeasonData, type TeamRoundRow } from '@/sync/season-scores';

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

/** Rows whose points or captain differ from what is saved (or are not saved yet). */
export function changedTeamRounds(computed: TeamRoundRow[], saved: { team_id: number; round_id: number; captain_id: number | null; points: number | null }[]) {
  const before = new Map(saved.map((r) => [`${r.team_id}:${r.round_id}`, r]));
  return computed.filter((r) => {
    const old = before.get(`${r.team_id}:${r.round_id}`);
    return !old || old.points !== r.points || old.captain_id !== r.captain_id;
  });
}

type ScoreRow = ReturnType<typeof toAthleteScoreRows>[number];
type SavedScore = Pick<ScoreRow, 'race_id' | 'athlete_id' | 'base' | 'bonus' | 'malus' | 'total' | 'breakdown'>;

/** Athlete scores to write (new or changed) and to delete (no longer computed). */
export function diffAthleteScores(computed: ScoreRow[], saved: SavedScore[]) {
  const key = (r: { race_id: number; athlete_id: number }) => `${r.race_id}:${r.athlete_id}`;
  const same = (a: SavedScore, b: SavedScore) =>
    a.base === b.base && a.bonus === b.bonus && a.malus === b.malus && a.total === b.total && JSON.stringify(a.breakdown) === JSON.stringify(b.breakdown);
  const before = new Map(saved.map((r) => [key(r), r]));
  const now = new Set(computed.map(key));
  return {
    write: computed.filter((r) => {
      const old = before.get(key(r));
      return !old || !same(old, r);
    }),
    remove: saved.filter((r) => !now.has(key(r))),
  };
}

/**
 * Recomputes the season's points and saves only what changed.
 * `recentDays`: team points only for the rounds with races in the last days (the
 * automatic imports, every few minutes on race days); without it, every round (the
 * nightly import and the admin's "Ricalcola"). Athlete points are always computed for
 * the whole season (a newcomer's first points depend on the earlier races) but they are
 * few. Built for thousands of teams (L5): no long lists of ids in the requests.
 */
export async function recomputeSeasonScores(db: Db, season: string, opts: { recentDays?: number; today?: string } = {}) {
  const rounds = must(await db.from('rounds').select('id, number').eq('season', season), 'read rounds');
  const roundIds = rounds.map((r) => r.id);
  const races = must(
    await db.from('races').select('id, round_id, race_date, discipline, country, is_finals, status, start_time').in('round_id', roundIds),
    'read races',
  );
  const raceIds = races.map((r) => r.id);
  const number = new Map(rounds.map((r) => [r.id, r.number]));

  // The rounds to recompute and, for reading less, the first round number that matters.
  let target: Set<number> | undefined;
  if (opts.recentDays !== undefined) {
    const today = opts.today ?? new Date().toISOString().slice(0, 10);
    const since = new Date(Date.parse(`${today}T12:00:00Z`) - opts.recentDays * 86_400_000).toISOString().slice(0, 10);
    target = new Set(races.filter((r) => r.race_date >= since && r.race_date <= today).map((r) => r.round_id));
  }
  const fromNumber = target ? Math.min(...[...target].map((id) => number.get(id)!), Infinity) : -Infinity;
  // Captains carry over from earlier rounds: read a few rounds before the first one.
  const readRoundIds = rounds.filter((r) => r.number >= fromNumber - 3).map((r) => r.id);
  // Lineup rows still valid at the first target round.
  const openAfter = rounds.filter((r) => r.number > fromNumber).map((r) => r.id);

  const teams = await readAll(
    (from, to) => db.from('teams').select('id, first_round_id, late_lock_at').eq('season', season).order('id').range(from, to),
    'read teams',
  );
  const results = await readAll(
    (from, to) =>
      db
        .from('race_results')
        .select('race_id, athlete_id, bib, rank, status, run1_rank, run2_rank, gap_to_winner_ms, injury_dnf')
        .in('race_id', raceIds)
        .order('race_id')
        .order('athlete_id')
        .range(from, to),
    'read results',
  );
  const data: SeasonData = {
    rounds,
    races,
    teams,
    results,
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
    members: [],
    teamRounds: [],
  };

  // Athlete points: whole season, written only where they changed.
  const scores = computeAthleteScores(data);
  const computedRows = toAthleteScoreRows(scores);
  const savedScores = await readAll(
    (from, to) =>
      db
        .from('athlete_race_scores')
        .select('race_id, athlete_id, base, bonus, malus, total, breakdown')
        .in('race_id', raceIds)
        .order('race_id')
        .order('athlete_id')
        .range(from, to),
    'read athlete scores',
  );
  const diff = diffAthleteScores(computedRows, savedScores as SavedScore[]);
  const stamp = new Date().toISOString();
  for (let i = 0; i < diff.write.length; i += PAGE) {
    must(
      await db
        .from('athlete_race_scores')
        .upsert(diff.write.slice(i, i + PAGE).map((r) => ({ ...r, computed_at: stamp })), { onConflict: 'race_id,athlete_id' }),
      'save athlete scores',
    );
  }
  const removeByRace = new Map<number, number[]>();
  for (const r of diff.remove) removeByRace.set(r.race_id, [...(removeByRace.get(r.race_id) ?? []), r.athlete_id]);
  for (const [raceId, athleteIds] of removeByRace) {
    must(await db.from('athlete_race_scores').delete().eq('race_id', raceId).in('athlete_id', athleteIds), 'clear athlete scores');
  }

  // Team points: lineups and captains read by season (no list of thousands of team ids).
  if (!target || target.size > 0) {
    data.members = await readAll((from, to) => {
      let q = db
        .from('team_members')
        .select('team_id, athlete_id, from_round, to_round, teams!inner(season)')
        .eq('teams.season', season);
      if (target) q = q.or(`to_round.is.null,to_round.in.(${openAfter.join(',') || 0})`);
      return q.order('id').range(from, to);
    }, 'read team members');
    const savedRounds = await readAll((from, to) => {
      let q = db
        .from('team_rounds')
        .select('team_id, round_id, captain_id, vice_id, points, teams!inner(season)')
        .eq('teams.season', season);
      if (target) q = q.in('round_id', readRoundIds.length > 0 ? readRoundIds : [0]);
      return q.order('team_id').order('round_id').range(from, to);
    }, 'read team rounds');
    data.teamRounds = savedRounds;

    const teamRows = computeTeamRounds(data, scores, target);
    const changed = changedTeamRounds(teamRows, savedRounds);
    for (let i = 0; i < changed.length; i += PAGE) {
      must(await db.from('team_rounds').upsert(changed.slice(i, i + PAGE), { onConflict: 'team_id,round_id' }), 'save team points');
    }
    const saved = await refreshStandings(db);
    return { athleteScores: diff.write.length, removedScores: diff.remove.length, teamRounds: changed.length, rounds: target?.size ?? null, standings: saved };
  }
  const saved = await refreshStandings(db);
  return { athleteScores: diff.write.length, removedScores: diff.remove.length, teamRounds: 0, rounds: 0, standings: saved };
}

/**
 * Saves the general standings once, after the points (load test of 23/11: computing them
 * at every opening slowed everything down with 1,000 openings a minute). Returns the
 * number of teams saved, or null before the database has the function (migration not
 * applied yet: the standings are then computed at every opening, as before).
 */
async function refreshStandings(db: Db): Promise<number | null> {
  const { data, error } = await db.rpc('refresh_season_standings');
  if (error) {
    if (error.code === 'PGRST202' || /refresh_season_standings/.test(error.message)) return null;
    throw new Error(`save general standings: ${error.message}`);
  }
  return data as number;
}

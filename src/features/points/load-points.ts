import { strings } from '@/constants/strings';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import type { ScoreItem } from '@/scoring';
import { must } from '@/sync/recompute';
import { romeTenOClock } from '@/sync/season-scores';

import { buildRounds, type PointsScore } from './breakdown';

type Member = { athlete_id: number; from_round: number; to_round: number | null; athletes: { first_name: string; last_name: string; nation: string } | null };
type TeamRound = { round_id: number; captain_id: number | null; points: number };
type Bonus = { id: number; points: number; reason: string; created_at: string };

/** Line-up, captains and bonuses of the owner's own team (RLS: owner only). */
async function readOwnTeam(teamId: number): Promise<{ members: Member[]; teamRounds: TeamRound[]; bonuses: Bonus[] }> {
  const [members, teamRounds] = await Promise.all([
    supabase
      .from('team_members')
      .select('athlete_id, from_round, to_round, athletes(first_name, last_name, nation)')
      .eq('team_id', teamId),
    supabase.from('team_rounds').select('round_id, captain_id, points').eq('team_id', teamId),
  ]).then(([c, d]) => [must(c, 'read team'), must(d, 'read team points')] as const);
  // Bonus points the admin gave the team (23/11/2026). Before the migration the table
  // does not exist: no bonuses.
  const bonusRows = await supabase.from('team_bonuses').select('id, points, reason, created_at').eq('team_id', teamId).order('created_at');
  return { members: members as Member[], teamRounds, bonuses: bonusRows.error ? [] : bonusRows.data };
}

/**
 * The same for any team, through the database function team_points_history (14/12/2026):
 * only the rounds already locked, so a change saved for the open round stays hidden.
 */
export async function readPublicTeam(teamId: number): Promise<{ name: string; members: Member[]; teamRounds: TeamRound[]; bonuses: Bonus[] } | null> {
  const { data, error } = await supabase.rpc('team_points_history', { p_team_id: teamId });
  if (error) throw new Error(error.message);
  return parsePublicTeam(data);
}

/** Turns the JSON of team_points_history into the rows the points view uses (null: no team). */
export function parsePublicTeam(json: unknown): { name: string; members: Member[]; teamRounds: TeamRound[]; bonuses: Bonus[] } | null {
  if (!json || typeof json !== 'object') return null;
  const j = json as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    name: String(j.name ?? ''),
    members: list(j.members).map((m) => ({
      athlete_id: Number(m.athlete_id),
      from_round: Number(m.from_round),
      to_round: num(m.to_round),
      athletes: { first_name: String(m.first_name ?? ''), last_name: String(m.last_name ?? ''), nation: String(m.nation ?? '') },
    })),
    teamRounds: list(j.team_rounds).map((r) => ({ round_id: Number(r.round_id), captain_id: num(r.captain_id), points: Number(r.points ?? 0) })),
    bonuses: list(j.bonuses).map((b) => ({ id: Number(b.id), points: Number(b.points ?? 0), reason: String(b.reason ?? ''), created_at: String(b.created_at ?? '') })),
  };
}

/**
 * Loads everything the points view needs for one team: the owner's own team (my points tab),
 * or, with `other`, any team through team_points_history (tap on the points in a ranking).
 */
export async function loadTeamPoints(teamId: number, other = false) {
  const season = await fetchCurrentSeason();
  const [rounds, races, catalog] = await Promise.all([
    supabase.from('rounds').select('id, number').eq('season', season),
    supabase
      .from('races')
      .select('id, round_id, race_date, start_time, location, discipline, gender, results_official, rounds!inner(season)')
      .eq('rounds.season', season)
      .eq('status', 'completed'),
    supabase.from('jury_bonus_types').select('code, label'),
  ]).then(([a, b, e]) => [must(a, 'read rounds'), must(b, 'read races'), must(e, 'read bonus names')] as const);
  const team = other ? await readPublicTeam(teamId) : await readOwnTeam(teamId);
  // Late entry (17/12/2026): a team that joined a running round scores only the races
  // starting after its own lock; the earlier ones of that round are left out.
  const entry = (await supabase.from('teams').select('first_round_id, late_lock_at').eq('id', teamId).maybeSingle()).data;
  const lateLock = entry?.late_lock_at ? Date.parse(entry.late_lock_at) : null;
  const skipped = new Set(
    lateLock === null
      ? []
      : races
          .filter((r) => r.round_id === entry?.first_round_id)
          .filter((r) => (r.start_time ? Date.parse(r.start_time) : romeTenOClock(r.race_date)) <= lateLock)
          .map((r) => r.id),
  );
  const members = team?.members ?? [];
  const teamRounds = team?.teamRounds ?? [];
  const bonuses = team?.bonuses ?? [];

  const athleteIds = [...new Set(members.map((m) => m.athlete_id))];
  const raceIds = races.map((r) => r.id);
  let scores: PointsScore[] = [];
  let updatedAt: string | null = null;
  /** Link to the post or video of each jury bonus, by race, athlete and code. */
  const evidence: Record<string, string> = {};
  if (athleteIds.length > 0 && raceIds.length > 0) {
    const [scoreRows, resultRows] = await Promise.all([
      supabase
        .from('athlete_race_scores')
        .select('race_id, athlete_id, total, breakdown, computed_at')
        .in('athlete_id', athleteIds)
        .in('race_id', raceIds),
      supabase.from('race_results').select('race_id, athlete_id, status, rank').in('athlete_id', athleteIds).in('race_id', raceIds),
    ]).then(([a, b]) => [must(a, 'read scores'), must(b, 'read results')] as const);
    const jury = await supabase.from('jury_bonuses').select('race_id, athlete_id, code, evidence_url').in('athlete_id', athleteIds).in('race_id', raceIds);
    for (const j of jury.data ?? []) if (j.evidence_url) evidence[`${j.race_id}:${j.athlete_id}:${j.code}`] = j.evidence_url;
    const results = new Map(resultRows.map((r) => [`${r.race_id}:${r.athlete_id}`, r]));
    scores = scoreRows.filter((s) => !skipped.has(s.race_id)).map((s) => {
      const result = results.get(`${s.race_id}:${s.athlete_id}`);
      if (!updatedAt || s.computed_at > updatedAt) updatedAt = s.computed_at;
      return {
        race_id: s.race_id,
        athlete_id: s.athlete_id,
        total: s.total,
        breakdown: s.breakdown as unknown as ScoreItem[],
        status: result?.status ?? 'OK',
        rank: result?.rank ?? null,
      };
    });
  }

  const discipline = (d: string) => strings.disciplines[d as keyof typeof strings.disciplines] ?? d;
  const rows = buildRounds({
    rounds,
    races: races.map((r) => ({
      id: r.id,
      round_id: r.round_id,
      race_date: r.race_date,
      label: `${r.location} · ${discipline(r.discipline)} ${r.gender}`,
      results_official: r.results_official,
    })),
    members: members.map((m) => ({
      athlete_id: m.athlete_id,
      name: m.athletes ? `${m.athletes.first_name} ${m.athletes.last_name}` : '?',
      nation: m.athletes?.nation,
      from_round: m.from_round,
      to_round: m.to_round,
    })),
    teamRounds,
    scores,
    today: new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' }),
  });
  return {
    name: (team && 'name' in team ? String(team.name) : null) as string | null,
    rounds: rows,
    total: rows.reduce((sum, r) => sum + r.points, 0) + bonuses.reduce((sum, b) => sum + b.points, 0),
    bonuses,
    updatedAt: updatedAt as string | null,
    juryLabels: Object.fromEntries(catalog.map((c) => [c.code, c.label])) as Record<string, string>,
    evidence,
  };
}

import { dateLocale } from '@/i18n/locale';
import { strings } from '@/constants/strings';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

import type { StandingRow } from '../standings/api';
import { SITE_ORIGIN } from '@/constants/site';

/** Shape of league_json() (supabase/migrations/20261104120000_standings_leagues.sql). */
export interface League {
  id: number;
  name: string;
  invite_code: string;
  closed: boolean;
  is_owner: boolean;
  start_round_number: number;
  members: number;
  my_rank?: number | null;
  /** League photo (09/12/2026); null or missing: the blue square with the initials. */
  foto_url?: string | null;
}

/** Server errors are short codes (e.g. 'league_closed'); this gives the Italian text. */
export class LeagueError extends Error {}
export function leagueErrorText(e: unknown): string {
  const code = e instanceof Error ? e.message : '';
  return strings.leagues.errors[code] ?? strings.leagues.errors.unknown;
}

function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new LeagueError(result.error.message);
  return result.data;
}

export async function loadMyLeagues(): Promise<League[]> {
  return check(await supabase.rpc('my_leagues')) as unknown as League[];
}

export async function createLeague(name: string): Promise<League> {
  return check(await supabase.rpc('create_league', { p_name: name })) as unknown as League;
}

export async function joinLeague(code: string): Promise<League> {
  return check(await supabase.rpc('join_league', { p_code: code })) as unknown as League;
}

export async function loadLeague(id: number): Promise<{ league: League; standings: StandingRow[] }> {
  const all = await loadMyLeagues();
  const league = all.find((l) => l.id === id);
  if (!league) throw new LeagueError('not_league_member');
  // At most 500 rows: leagues are among friends, but nothing stops a very big one.
  const standings = check(await supabase.rpc('league_standings', { p_league_id: id }).order('rank').range(0, 499)) ?? [];
  return { league, standings };
}

export async function updateLeague(id: number, patch: { name?: string; startRound?: number; closed?: boolean }) {
  return check(
    await supabase.rpc('update_league', {
      p_league_id: id,
      ...(patch.name !== undefined ? { p_name: patch.name } : {}),
      ...(patch.startRound !== undefined ? { p_start_round: patch.startRound } : {}),
      ...(patch.closed !== undefined ? { p_closed: patch.closed } : {}),
    }),
  ) as unknown as League;
}

export async function removeMember(id: number, teamId: number) {
  check(await supabase.rpc('remove_league_member', { p_league_id: id, p_team_id: teamId }));
}

export async function leaveLeague(id: number) {
  check(await supabase.rpc('leave_league', { p_league_id: id }));
}

/** First race day of every block of the season, by its number (labels by date, no "giornata"). */
export async function loadRoundStarts(): Promise<Map<number, string>> {
  const season = await fetchCurrentSeason();
  const rounds = must(await supabase.from('rounds').select('number, start_date').eq('season', season), 'read rounds');
  return new Map(rounds.map((r) => [r.number, r.start_date]));
}

/** "14 nov" for a date like 2026-11-14. */
export const shortDate = (date: string | undefined) =>
  date ? new Date(`${date}T12:00:00Z`).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '') : '–';

export async function lastRoundNumber(): Promise<number> {
  const season = await fetchCurrentSeason();
  const rounds = must(await supabase.from('rounds').select('number').eq('season', season), 'read rounds');
  return Math.max(...rounds.map((r) => r.number));
}

/** Link that opens the app and joins the league. */
export function inviteLink(code: string): string {
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : SITE_ORIGIN;
  return `${origin}/join?code=${code}`;
}

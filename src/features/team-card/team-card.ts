import type { ListedAthlete } from '@/features/athletes/filter';

/** One athlete of a team's line-up, as returned by the database function team_card. */
export interface CardAthlete extends ListedAthlete {
  is_captain: boolean;
}

/** The public data of a team and its line-up for the round in play (null: not locked yet). */
export interface TeamCard {
  teamId: number;
  name: string;
  fotoUrl: string | null;
  roundNumber: number | null;
  lineup: CardAthlete[] | null;
}

/** Turns the JSON of team_card into a typed card (null when the team does not exist). */
export function parseTeamCard(json: unknown): TeamCard | null {
  if (!json || typeof json !== 'object') return null;
  const j = json as Record<string, unknown>;
  const rows = Array.isArray(j.lineup) ? (j.lineup as Record<string, unknown>[]) : null;
  return {
    teamId: Number(j.team_id),
    name: String(j.name ?? ''),
    fotoUrl: typeof j.foto_url === 'string' ? j.foto_url : null,
    roundNumber: typeof j.round_number === 'number' ? j.round_number : null,
    // Without a locked round the line-up stays hidden, even if a list came by mistake.
    lineup:
      rows && typeof j.round_number === 'number'
        ? rows.map((r) => ({
            id: Number(r.athlete_id),
            first_name: String(r.first_name ?? ''),
            last_name: String(r.last_name ?? ''),
            gender: String(r.gender ?? ''),
            nation: String(r.nation ?? ''),
            disciplines: Array.isArray(r.disciplines) ? (r.disciplines as string[]) : [],
            price: Number(r.price ?? 0),
            popularity: Number(r.popularity ?? 0),
            photo_path: typeof r.photo_path === 'string' ? r.photo_path : null,
            is_captain: r.is_captain === true,
          }))
        : null,
  };
}

/** Opens the team card of a team (used by every ranking and list). */
export function teamCardParams(teamId: number, rank?: number, points?: number) {
  const params: Record<string, string> = { id: String(teamId) };
  if (rank !== undefined) params.rank = String(rank);
  if (points !== undefined) params.points = String(points);
  return { pathname: '/team-card' as const, params };
}

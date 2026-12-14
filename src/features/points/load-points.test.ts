import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ supabase: {} }));
vi.mock('@/lib/season', () => ({ fetchCurrentSeason: async () => '2026/27' }));
vi.mock('@/sync/recompute', () => ({ must: (r: { data: unknown }) => r.data }));

const { parsePublicTeam } = await import('./load-points');

describe('team_points_history', () => {
  it('reads the locked rounds of another team', () => {
    const team = parsePublicTeam({
      team_id: 191,
      name: 'Il Gare81',
      team_rounds: [{ round_id: 6, captain_id: 172, points: 260 }],
      members: [
        { athlete_id: 162, first_name: 'Sofia', last_name: 'Goggia', nation: 'ITA', from_round: 4, to_round: null },
        { athlete_id: 169, first_name: 'Cornelia', last_name: 'Hütter', nation: 'AUT', from_round: 4, to_round: 6 },
      ],
      bonuses: [],
    });
    expect(team?.name).toBe('Il Gare81');
    expect(team?.teamRounds).toEqual([{ round_id: 6, captain_id: 172, points: 260 }]);
    expect(team?.members[0]).toMatchObject({ athlete_id: 162, to_round: null, athletes: { last_name: 'Goggia', nation: 'ITA' } });
    expect(team?.members[1].to_round).toBe(6);
  });
  it('returns null for a missing team and empty lists for missing fields', () => {
    expect(parsePublicTeam(null)).toBeNull();
    expect(parsePublicTeam({ name: 'X' })).toEqual({ name: 'X', members: [], teamRounds: [], bonuses: [] });
  });
});

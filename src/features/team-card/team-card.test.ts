import { describe, expect, it } from 'vitest';

import { parseTeamCard, teamCardParams } from './team-card';

const athlete = { athlete_id: 7, first_name: 'Marta', last_name: 'Rossi', gender: 'F', nation: 'ITA', disciplines: ['SL'], price: 12, popularity: 3, photo_path: null, is_captain: true };

describe('team card', () => {
  it('reads the line-up of a locked round', () => {
    const card = parseTeamCard({ team_id: 5, name: 'Valanga', foto_url: null, round_number: 3, lineup: [athlete] });
    expect(card?.roundNumber).toBe(3);
    expect(card?.lineup?.[0]).toMatchObject({ id: 7, price: 12, is_captain: true });
  });
  it('shows no line-up before the first lock', () => {
    const card = parseTeamCard({ team_id: 5, name: 'Valanga', foto_url: null, round_number: null, lineup: null });
    expect(card?.lineup).toBeNull();
    // Even a list sent by mistake stays hidden without a locked round.
    expect(parseTeamCard({ team_id: 5, name: 'V', round_number: null, lineup: [athlete] })?.lineup).toBeNull();
  });
  it('returns null for a missing team', () => {
    expect(parseTeamCard(null)).toBeNull();
  });
  it('builds the route params', () => {
    expect(teamCardParams(5, 2, 40).params).toEqual({ id: '5', rank: '2', points: '40' });
    expect(teamCardParams(5).params).toEqual({ id: '5' });
  });
});

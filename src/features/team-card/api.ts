import { supabase } from '@/lib/supabase';

import { parseTeamCard, type TeamCard } from './team-card';

export async function loadTeamCard(teamId: number): Promise<TeamCard | null> {
  const { data, error } = await supabase.rpc('team_card', { p_team_id: teamId });
  if (error) throw new Error(error.message);
  return parseTeamCard(data);
}

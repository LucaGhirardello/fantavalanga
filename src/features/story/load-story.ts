import { strings } from '@/constants/strings';
import { loadTeamPoints } from '@/features/points/load-points';
import { supabase } from '@/lib/supabase';

import { buildStory, type StoryLeague } from './build-story';

/** Everything the stories of one round need (null: the round has no points yet). */
export async function loadStory(teamId: number, roundNumber: number | null) {
  const points = await loadTeamPoints(teamId);
  const round = roundNumber === null ? points.rounds[0] : points.rounds.find((r) => r.number === roundNumber);
  if (!round) return null;
  // Position and leagues are a bonus: the story works without them.
  const [standings, leagues] = await Promise.all([
    supabase.rpc('round_standings', { p_round_number: round.number }),
    supabase.rpc('my_leagues'),
  ]);
  const rows = (standings.data ?? []) as { team_id: number; rank: number }[];
  const mine = rows.find((r) => r.team_id === teamId);
  const myLeagues = ((leagues.data ?? []) as unknown as { name: string; my_rank?: number | null; members: number }[]).map(
    (l): StoryLeague => ({ name: l.name, rank: l.my_rank ?? null, members: l.members }),
  );
  return {
    slides: buildStory({ round, rank: mine?.rank ?? null, teams: rows.length || null, leagues: myLeagues, flopLines: strings.story.flopLines.length }),
    juryLabels: points.juryLabels,
  };
}

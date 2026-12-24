import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/button';
import { Message } from '@/components/screen';
import { strings } from '@/constants/strings';
import { loadTeamPoints } from '@/features/points/load-points';
import { PointsView } from '@/features/points/points-view';
import { useTeam } from '@/features/team/team-context';
import { useBlocks } from '@/features/block/blocks';
import { useAsync } from '@/hooks/use-async';
import { useAuth } from '@/lib/auth';

const t = strings.points;

/**
 * The points of any team, round by round and race by race (Luca, 14/12/2026): opened by
 * tapping the points of a team in a ranking or from its team card. Only rounds already
 * locked are shown (database function team_points_history).
 */
export default function TeamPointsScreen() {
  const { session } = useAuth();
  const { state } = useTeam();
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const teamId = Number(id);

  if (!session) {
    return (
      <Message text={t.loginNeededOther}>
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Message>
    );
  }
  if (!state) return <Message />;
  return <OtherTeamPoints teamId={teamId} name={name} mine={state.team?.id === teamId} />;
}

function OtherTeamPoints({ teamId, name, mine }: { teamId: number; name?: string; mine: boolean }) {
  const blocks = useBlocks();
  const load = useCallback(() => loadTeamPoints(teamId, !mine), [teamId, mine]);
  const { data, error, reload } = useAsync(load, { refreshOnFocus: true });
  const [open, setOpen] = useState<number | null>(null);

  if (error) {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
      </Message>
    );
  }
  if (!data) return <Message />;
  return (
    <>
      <Stack.Screen options={{ title: blocks.teams.has(teamId) ? strings.block.hiddenTeam : (data.name ?? name ?? t.otherTitle) }} />
      <PointsView data={data} open={open} setOpen={setOpen} other={!mine} />
    </>
  );
}

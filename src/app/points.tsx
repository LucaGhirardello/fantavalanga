import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { Button } from '@/components/button';
import { Message } from '@/components/screen';
import { strings } from '@/constants/strings';
import { loadTeamPoints } from '@/features/points/load-points';
import { PointsView } from '@/features/points/points-view';
import { useTeam } from '@/features/team/team-context';
import { useAsync } from '@/hooks/use-async';
import { useAuth } from '@/lib/auth';

const t = strings.points;

export default function PointsScreen() {
  const { session } = useAuth();
  const { state } = useTeam();
  const teamId = state?.team?.id ?? null;

  if (!session) {
    return (
      <Message text={t.loginNeeded}>
        <Button label={strings.login.button} onPress={() => router.push('/login')} />
      </Message>
    );
  }
  if (!state) return <Message />;
  if (teamId === null) return <Message text={t.noTeam} />;
  return <TeamPoints teamId={teamId} />;
}

function TeamPoints({ teamId }: { teamId: number }) {
  const load = useCallback(() => loadTeamPoints(teamId), [teamId]);
  // Points change after every import: reload when the tab is shown again.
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
  return <PointsView data={data} open={open} setOpen={setOpen} />;
}


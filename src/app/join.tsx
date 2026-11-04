import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Message } from '@/components/screen';
import { strings } from '@/constants/strings';
import { joinLeague, leagueErrorText } from '@/features/leagues/api';
import { savePendingInvite } from '@/features/leagues/pending-invite';
import { useTeam } from '@/features/team/team-context';
import { useAuth } from '@/lib/auth';

const t = strings.leagues;

/** Invite link: /join?code=ABC234 joins the league and opens it. */
export default function JoinScreen() {
  const code = useLocalSearchParams<{ code?: string }>().code ?? '';
  const { session, loading } = useAuth();
  const { state } = useTeam();
  const [error, setError] = useState<string | null>(null);
  const teamId = state?.team?.id ?? null;

  // Not ready to join yet: remember the code for after sign-in and team creation.
  useEffect(() => {
    if (!loading && code && (!session || (state && teamId === null))) void savePendingInvite(code);
  }, [loading, code, session, state, teamId]);

  useEffect(() => {
    if (!session || teamId === null || !code) return;
    let active = true;
    joinLeague(code)
      .then((league) => active && router.replace({ pathname: '/league', params: { id: String(league.id) } }))
      .catch((e) => active && setError(leagueErrorText(e)));
    return () => {
      active = false;
    };
  }, [session, teamId, code]);

  if (loading || (session && !state)) return <Message />;
  if (!session || teamId === null) {
    return (
      <Message text={t.joinLogin}>
        {!session && <Button label={strings.login.button} onPress={() => router.push('/login')} />}
        {session && <Button label={strings.team.create.button} onPress={() => router.replace('/')} />}
      </Message>
    );
  }
  if (error) {
    return (
      <Message text={error}>
        <Button label={t.title} onPress={() => router.replace('/leagues')} />
      </Message>
    );
  }
  return <Message text={t.joining} />;
}

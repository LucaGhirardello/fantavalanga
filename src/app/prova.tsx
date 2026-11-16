import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { useIsAdmin } from '@/features/admin/use-is-admin';
import { clearPendingInvite } from '@/features/leagues/pending-invite-reset';
import { useTeam } from '@/features/team/team-context';
import { useTour } from '@/features/tour/tour-context';
import { OnScene } from '@/grafica/on-scene';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const t = strings.tryout;

/**
 * /prova: try the app again from the start, as a first-time visitor.
 * Opening it already makes this device forget the intro and any invite code.
 */
export default function TryoutScreen() {
  // Over this week's scene, as the tabs and the login (Luca, 16/11).
  return (
    <OnScene>
      <Tryout />
    </OnScene>
  );
}

function Tryout() {
  const theme = useTheme();
  const { session } = useAuth();
  const { state, reload } = useTeam();
  const admin = useIsAdmin();
  const { resetIntro } = useTour();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    resetIntro();
    void clearPendingInvite();
  }, [resetIntro]);

  async function asVisitor() {
    setBusy(true);
    await supabase.auth.signOut();
    router.replace('/');
  }

  async function deleteTeam() {
    if (!state?.team) return;
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setBusy(true);
    setError(null);
    // Only admins may delete teams (database rules); the team's lineups, rounds,
    // league memberships and the leagues it created go with it.
    const { error: deleteError } = await supabase.from('teams').delete().eq('id', state.team.id);
    if (deleteError) {
      setError(strings.admin.error(deleteError.message));
      setBusy(false);
      return;
    }
    await reload();
    router.replace('/');
  }

  return (
    <Screen title={t.title}>
      <ThemedText>{t.intro}</ThemedText>
      <Card style={{ gap: 12 }}>
        <ThemedText type="smallBold">{t.visitorTitle}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.visitorText}
        </ThemedText>
        <Button label={t.visitor} onPress={() => void asVisitor()} loading={busy && !confirm} />
      </Card>
      {session && admin && state?.team && (
        <Card outlined style={{ gap: 12 }}>
          <ThemedText type="smallBold">{t.deleteTitle(state.team.name)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t.deleteText}
          </ThemedText>
          {confirm && <ThemedText style={{ color: theme.danger }}>{t.confirm}</ThemedText>}
          <Button label={confirm ? t.deleteConfirm : t.delete} variant="secondary" onPress={() => void deleteTeam()} loading={busy && confirm} />
          {error && <ThemedText style={{ color: theme.danger }}>{error}</ThemedText>}
        </Card>
      )}
    </Screen>
  );
}

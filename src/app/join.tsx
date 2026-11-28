import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Message } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { joinLeague, leagueErrorText } from '@/features/leagues/api';
import { savePendingInvite, takePendingInvite } from '@/features/leagues/pending-invite';
import { useTeam } from '@/features/team/team-context';
import { cleanInviteCode, type LeaguePreview } from '@/share/invite-preview';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

const t = strings.leagues.invite;

/**
 * In Chrome on Android, a link to open the invite in the app when it is installed (Android
 * asks which app to use); without the app, the same page again. When the app links are
 * verified (ANDROID_CERT_SHA256) Android opens the app by itself and this page is not seen.
 */
function androidAppLink(code: string): string | null {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !/android/i.test(navigator.userAgent)) return null;
  if (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) return null;
  const back = encodeURIComponent(window.location.href);
  return `intent://join?code=${code}#Intent;scheme=fantavalanga;package=com.fantavalanga.app;S.browser_fallback_url=${back};end`;
}

/**
 * Invite link /join?code=ABC234 (Luca, 24/11): it says which league, asks to confirm with
 * the account in use (or to switch account), and always has a way out. Not signed in or
 * without a team yet: the code is kept and used right after.
 */
export default function JoinScreen() {
  // "lega" when coming back from the sign-in link with the invite in it (28/11).
  const params = useLocalSearchParams<{ code?: string; lega?: string }>();
  const code = cleanInviteCode(params.code ?? params.lega ?? null);
  const { session, loading } = useAuth();
  const { state, status, reload } = useTeam();
  const [preview, setPreview] = useState<LeaguePreview | null | undefined>(undefined);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const team = state?.team ?? null;

  // Name of the league and how many teams (the same text as the link preview).
  useEffect(() => {
    if (!code) return;
    let active = true;
    // Not in the generated database types (migration of 21/11): called by name.
    const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args: object) => PromiseLike<{ data: unknown }>;
    rpc('league_invite_preview', { p_code: code })
      .then(({ data }) => active && setPreview((data as unknown as LeaguePreview | null) ?? null), () => active && setPreview(null));
    return () => {
      active = false;
    };
  }, [code]);

  // Not ready to join yet: remember the code for after sign-in and team creation.
  // A closed league: nothing to keep.
  useEffect(() => {
    if (!code || loading || preview === undefined) return;
    if (preview?.closed) void takePendingInvite();
    else if (!session || (state && !team)) void savePendingInvite(code);
  }, [code, loading, preview, session, state, team]);

  // Signed in without a team (Luca, 28/11): straight to making the team; the code is kept
  // and the invite comes back as soon as the team is saved.
  const needsTeam = !!code && !!session && !!state && !team && !preview?.closed && preview !== undefined;
  useEffect(() => {
    if (!needsTeam || !code) return;
    void savePendingInvite(code).then(() => router.replace('/'));
  }, [needsTeam, code]);

  const leave = () => router.replace('/leagues');
  // "Non ora": the kept code is forgotten, so the Leagues tab does not join by itself later.
  const notNow = (to: '/' | '/leagues') => {
    void takePendingInvite();
    router.replace(to);
  };

  if (!code) {
    return (
      <Message text={t.badLink}>
        <Button label={t.toLeagues} onPress={leave} />
      </Message>
    );
  }
  if (preview?.closed) {
    return (
      <Message text={t.closed}>
        <Button label={t.toLeagues} onPress={leave} />
      </Message>
    );
  }
  if (session && status === 'error') {
    return (
      <Message text={t.loadError}>
        <Button label={strings.athletes.retry} onPress={reload} />
        <Button label={t.toLeagues} variant="secondary" onPress={leave} />
      </Message>
    );
  }
  if (loading || preview === undefined || (session && !state) || needsTeam) return <Message />;

  const appLink = androidAppLink(code);
  const head = (
    <View style={styles.head}>
      <ThemedText type="subtitle">{preview ? t.league(preview.name) : t.unknownLeague}</ThemedText>
      {preview && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.teams(preview.members)}
        </ThemedText>
      )}
      {appLink && (
        <ThemedText type="linkPrimary" accessibilityRole="link" onPress={() => window.location.assign(appLink)}>
          {t.openApp}
        </ThemedText>
      )}
    </View>
  );

  if (!session) {
    return (
      <Message>
        {head}
        <ThemedText>{t.signInText}</ThemedText>
        <Button label={t.signIn} onPress={() => router.push('/login')} />
        <Button label={t.notNow} variant="secondary" onPress={() => notNow('/')} />
      </Message>
    );
  }

  const email = session.user.email ?? session.user.user_metadata?.email ?? '';
  // Switch account: the code stays on the device, after signing in the invite comes back.
  const otherAccount = async () => {
    await savePendingInvite(code);
    await supabase.auth.signOut();
    router.replace('/login');
  };
  const account = (
    <Card style={styles.account}>
      <ThemedText type="small" themeColor="textSecondary">
        {t.as}
      </ThemedText>
      <ThemedText type="smallBold">{email}</ThemedText>
      {team && (
        <ThemedText type="small" themeColor="textSecondary">
          {t.teamName(team.name)}
        </ThemedText>
      )}
    </Card>
  );

  if (!team) {
    return (
      <Message>
        {head}
        {account}
        <ThemedText>{t.createTeamText}</ThemedText>
        <Button label={t.createTeam} onPress={() => router.replace('/')} />
        <Button label={t.otherAccount} variant="secondary" onPress={otherAccount} />
      </Message>
    );
  }

  const join = async () => {
    setJoining(true);
    setError(null);
    try {
      const league = await joinLeague(code);
      await takePendingInvite();
      // The Leagues tab underneath, so "back" from the league goes there.
      router.replace('/leagues');
      router.push({ pathname: '/league', params: { id: String(league.id) } });
    } catch (e) {
      setError(leagueErrorText(e));
      setJoining(false);
    }
  };

  return (
    <Message>
      {head}
      {account}
      {error && <ThemedText themeColor="danger">{error}</ThemedText>}
      <Button label={t.join} onPress={join} loading={joining} />
      <Button label={t.otherAccount} variant="secondary" onPress={otherAccount} />
      <ThemedText type="linkPrimary" accessibilityRole="link" onPress={() => notNow('/leagues')} style={styles.center}>
        {t.notNow}
      </ThemedText>
    </Message>
  );
}

const styles = StyleSheet.create({
  head: {
    gap: Spacing.one,
  },
  account: {
    gap: 2,
  },
  center: {
    textAlign: 'center',
  },
});

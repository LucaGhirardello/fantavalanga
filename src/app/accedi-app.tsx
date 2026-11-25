// fantavalanga.com/accedi-app (Luca, 24/11): "Continua con Google" of the phone apps.
// The apps used to open Supabase's page, and Google then wrote "…supabase.co", which
// looked like a scam. Now the app opens this page of our site in its secure sheet:
// Google's own button signs in on fantavalanga.com (Google shows our address, or
// "FantaValanga" once the brand is verified), then the page hands the new session back
// to the app through fantavalanga://auth, as the email link does.
//
// The page has its own Supabase client, kept in the tab's session storage: it never
// touches the session of someone who also uses the website in the same browser, and
// every visit starts from zero (so another Google account can be chosen).
// Without the Google button configured on the site (GitHub secret GOOGLE_WEB_CLIENT_ID)
// the page falls back to Supabase's own Google page, as before.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Button } from '@/components/button';
import { GoogleWebButton } from '@/components/google-web-button';
import { Message } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Wordmark } from '@/components/wordmark';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { googleButtonAvailable } from '@/lib/google-web';

const t = strings.login.appBridge;
const STORAGE_KEY = 'skigame-app-signin';

/** Where the app waits for the session (see src/lib/native-auth.ts). */
function appReturn(session: Session): string {
  const p = new URLSearchParams({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: String(session.expires_in ?? 3600),
    token_type: 'bearer',
  });
  return `fantavalanga://auth#${p.toString()}`;
}

function tabStorage() {
  return {
    getItem: (k: string) => window.sessionStorage.getItem(k),
    setItem: (k: string, v: string) => window.sessionStorage.setItem(k, v),
    removeItem: (k: string) => window.sessionStorage.removeItem(k),
  };
}

export default function AppSignInScreen() {
  if (Platform.OS !== 'web') return <Redirect href="/login" />;
  return <AppSignIn />;
}

function AppSignIn() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ app?: string; code?: string }>();
  const fromApp = params.app === '1';
  const [back, setBack] = useState<string | null>(null);
  const [error, setError] = useState(false);

  // A fresh client for this visit: the old session of an earlier visit is dropped first,
  // unless Supabase's own page just came back here with a code to exchange.
  const client = useMemo<SupabaseClient>(() => {
    if (!params.code) {
      for (const k of Object.keys(window.sessionStorage)) if (k.startsWith(STORAGE_KEY)) window.sessionStorage.removeItem(k);
    }
    return createClient(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '', {
      auth: { storageKey: STORAGE_KEY, storage: tabStorage(), persistSession: true, autoRefreshToken: false, detectSessionInUrl: true, flowType: 'pkce' },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one client for the whole visit
  }, []);

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) return;
      const url = appReturn(session);
      setBack(url);
      // The secure sheet of the app closes by itself on this address.
      window.location.href = url;
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const onError = useCallback(() => setError(true), []);
  const supabasePage = async () => {
    setError(false);
    const { error: e } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/accedi-app?app=1`, queryParams: { prompt: 'select_account' } } });
    if (e) setError(true);
  };

  if (!fromApp) {
    return (
      <Message text={t.onlyApp}>
        <Button label={t.home} onPress={() => router.replace('/')} />
      </Message>
    );
  }

  if (back) {
    return (
      <Message>
        <ThemedText type="subtitle">{t.done}</ThemedText>
        {/* A tap on a link always opens the app, even where the browser waits for one. */}
        <Button label={t.back} onPress={() => (window.location.href = back)} />
      </Message>
    );
  }

  return (
    <Message>
      <View style={styles.brand}>
        <Wordmark size={28} />
        <ThemedText type="subtitle" style={styles.center}>
          {t.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t.text}
        </ThemedText>
      </View>
      {googleButtonAvailable() ? (
        <GoogleWebButton client={client} onError={onError} />
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => void supabasePage()}
          style={({ pressed }) => [styles.provider, { borderColor: theme.barBorder, backgroundColor: theme.backgroundElement }, pressed && styles.pressed]}>
          <Ionicons name="logo-google" size={20} color={theme.text} />
          <ThemedText type="smallBold">{strings.login.google}</ThemedText>
        </Pressable>
      )}
      {error && <ThemedText themeColor="danger">{strings.login.oauthError}</ThemedText>}
      {/* If Google's button cannot open here, the old way still works. */}
      {googleButtonAvailable() && (
        <ThemedText type="small" themeColor="textSecondary" accessibilityRole="link" onPress={() => void supabasePage()} style={styles.center}>
          {t.fallback}
        </ThemedText>
      )}
    </Message>
  );
}

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  center: {
    textAlign: 'center',
  },
  provider: {
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

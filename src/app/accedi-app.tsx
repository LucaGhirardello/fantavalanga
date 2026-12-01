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
// Since 01/12 (Luca: "a second screen with another «Continua con Google»") the page
// shows nothing to tap: it goes straight to Google's account chooser and back.
//   * With the web client ID (GitHub secret GOOGLE_WEB_CLIENT_ID): straight to Google's
//     own page (OpenID, response_type=id_token) with fantavalanga.com/accedi-app as the
//     return address, so Google never shows "…supabase.co"; the ID token comes back in
//     the address and is handed to Supabase with the nonce kept in this tab.
//     Google Cloud must list https://fantavalanga.com/accedi-app among the client's
//     "Authorized redirect URIs".
//   * Without it: straight to Supabase's own Google page, as the old button did.
// If anything fails, the page shows the buttons again, with the reason.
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
import { GOOGLE_CLIENT_ID, googleButtonAvailable } from '@/lib/google-web';

const t = strings.login.appBridge;
const STORAGE_KEY = 'skigame-app-signin';
const NONCE_KEY = 'skigame-app-signin-nonce';
// Marks Google's return to this page as coming from the app (Google keeps it in "state").
const FROM_APP_STATE = 'app';

async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** What Google put after "#" when it came back here: id_token, state, error. */
function googleReturn(): URLSearchParams {
  return new URLSearchParams(window.location.hash.replace(/^#/, ''));
}

/** Google's own sign-in page, coming back to this page with an ID token. */
async function googlePageUrl(): Promise<string> {
  const nonce = crypto.randomUUID();
  window.sessionStorage.setItem(NONCE_KEY, nonce);
  const p = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: `${window.location.origin}/accedi-app`,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: await sha256Hex(nonce),
    prompt: 'select_account',
    state: FROM_APP_STATE,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p.toString()}`;
}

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
  // Google's page comes back without "?app=1" but with state=app after "#".
  const [returned] = useState(googleReturn);
  const fromApp = params.app === '1' || returned.get('state') === FROM_APP_STATE;
  const [back, setBack] = useState<string | null>(null);
  // Google said no (or the person closed its page): show the buttons with the reason.
  const [error, setError] = useState(() => fromApp && Boolean(returned.get('error')));
  // While going to Google or handing its answer to Supabase: no buttons, just a line.
  const [working, setWorking] = useState(fromApp && !returned.get('error'));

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

  // Straight on, without a second «Continua con Google» (01/12): Google's answer is handed
  // to Supabase; otherwise off to Google's page (or Supabase's, without the client ID).
  useEffect(() => {
    if (!fromApp || params.code || returned.get('error')) return;
    const failed = ({ error: e }: { error: unknown }) => {
      if (!e) return;
      setError(true);
      setWorking(false);
    };
    const idToken = returned.get('id_token');
    if (idToken) {
      const nonce = window.sessionStorage.getItem(NONCE_KEY) ?? undefined;
      window.sessionStorage.removeItem(NONCE_KEY);
      window.history.replaceState(null, '', `${window.location.pathname}?app=1`);
      void client.auth.signInWithIdToken({ provider: 'google', token: idToken, nonce }).then(failed);
    } else if (GOOGLE_CLIENT_ID) {
      void googlePageUrl().then((url) => window.location.replace(url));
    } else {
      void client.auth
        .signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/accedi-app?app=1`, queryParams: { prompt: 'select_account' } } })
        .then(failed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per visit
  }, []);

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

  if (working && !error) return <Message text={t.opening} />;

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

// Signing in from the phone apps (L1–L3, lancio di dicembre). On the web Supabase
// handles everything in the page; in the apps:
//   * the email link and "Continua con Google" come back to fantavalanga://auth with the
//     session in the address, which completeSignIn() reads;
//   * on iPhone, "Accedi con Apple" uses Apple's own sheet and hands its token to Supabase.
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { SITE_ORIGIN } from '@/constants/site';

import { supabase } from './supabase';

/** Where Supabase sends people back after the email link or Google. */
export function authRedirect(): string {
  if (Platform.OS === 'web') return typeof window === 'undefined' ? '' : window.location.origin;
  return Linking.createURL('auth', { scheme: 'fantavalanga' });
}

/** Reads a session from an address like fantavalanga://auth#access_token=…&refresh_token=… or ?code=… */
export function authParams(url: string): { accessToken?: string; refreshToken?: string; code?: string; error?: string } {
  const take = (part: string) => new URLSearchParams(part);
  const hash = url.includes('#') ? take(url.slice(url.indexOf('#') + 1)) : new URLSearchParams();
  const query = url.includes('?') ? take(url.slice(url.indexOf('?') + 1).split('#')[0]) : new URLSearchParams();
  const get = (k: string) => hash.get(k) ?? query.get(k) ?? undefined;
  return {
    accessToken: get('access_token'),
    refreshToken: get('refresh_token'),
    code: get('code'),
    error: get('error_description') ?? get('error'),
  };
}

/** Completes the sign-in from the address the app was opened with; true when signed in. */
export async function completeSignIn(url: string): Promise<boolean> {
  const p = authParams(url);
  if (p.accessToken && p.refreshToken) {
    const { error } = await supabase.auth.setSession({ access_token: p.accessToken, refresh_token: p.refreshToken });
    return !error;
  }
  if (p.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(p.code);
    return !error;
  }
  return false;
}

/**
 * "Continua con Google" inside the app (Luca, 24/11): our own page fantavalanga.com/accedi-app
 * in a secure sheet, so Google shows fantavalanga.com and never "…supabase.co". The page
 * signs in with Google and comes back to fantavalanga://auth with the session.
 */
async function signInWithGoogleInApp(): Promise<boolean | null> {
  const redirectTo = authRedirect();
  const result = await WebBrowser.openAuthSessionAsync(`${SITE_ORIGIN}/accedi-app?app=1`, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') return null;
  if (result.type !== 'success') return false;
  return completeSignIn(result.url);
}

/**
 * "Continua con Google/Apple" inside the app: Google through our site, Apple through Supabase's
 * page. true = signed in, false = failed, null = closed by the user (no error to show).
 */
export async function signInWithProviderInApp(provider: 'google' | 'apple'): Promise<boolean | null> {
  if (provider === 'google') return signInWithGoogleInApp();
  const redirectTo = authRedirect();
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) return false;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'cancel' || result.type === 'dismiss') return null;
  if (result.type !== 'success') return false;
  return completeSignIn(result.url);
}

/** Apple's own "Accedi con Apple" sheet (iPhone only). */
export async function appleAvailable(): Promise<boolean> {
  return Platform.OS === 'ios' && (await AppleAuthentication.isAvailableAsync().catch(() => false));
}

/** true = signed in, false = failed, null = the user closed Apple's sheet. */
export async function signInWithAppleNative(): Promise<boolean | null> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) return false;
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    return !error;
  } catch (e) {
    // Closed by the user: no error message (review of 24/12); anything else is a failure.
    if ((e as { code?: string } | null)?.code === 'ERR_REQUEST_CANCELED') return null;
    return false;
  }
}

import type { User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

/** Apple's page on how to stop using Sign in with Apple with an app (the manual way, Apple TN3194). */
export const APPLE_MANUAL_URL = 'https://support.apple.com/102571';

/** The account can sign in with Apple (it has an Apple identity). */
export function usesApple(user: Pick<User, 'identities' | 'app_metadata'> | null | undefined): boolean {
  if (!user) return false;
  if ((user.identities ?? []).some((i) => i.provider === 'apple')) return true;
  const providers: unknown = user.app_metadata?.providers;
  return Array.isArray(providers) && providers.includes('apple');
}

/**
 * - 'revoked': FantaValanga is gone from the person's Apple ID;
 * - 'cancelled': they closed Apple's sheet (nothing is deleted, they can try again);
 * - 'manual': not possible here (site, Android, server not ready, another Apple ID, no
 *   network): the account is deleted all the same and the person is shown how to remove
 *   FantaValanga in their Apple settings.
 */
export type AppleDisconnect = 'revoked' | 'cancelled' | 'manual';

const isTrue = (data: unknown, key: 'ready' | 'revoked') => (data as Record<string, unknown> | null)?.[key] === true;

/**
 * Before deleting an account that signed in with Apple (Apple TN3194, App Store 5.1.1(v)):
 * asks the server whether it can revoke (so Apple's sheet never opens for nothing), then
 * Apple's sheet for a fresh code, then the server revokes the tokens with it
 * (supabase/functions/apple-revoke). Never throws.
 */
export async function disconnectApple(): Promise<AppleDisconnect> {
  if (Platform.OS !== 'ios') return 'manual';
  const probe = await supabase.functions.invoke('apple-revoke', { body: { probe: true } }).catch(() => null);
  if (!probe || probe.error || !isTrue(probe.data, 'ready')) return 'manual';
  let code: string | null;
  try {
    code = (await AppleAuthentication.signInAsync({ requestedScopes: [] })).authorizationCode;
  } catch (e) {
    return (e as { code?: string } | null)?.code === 'ERR_REQUEST_CANCELED' ? 'cancelled' : 'manual';
  }
  if (!code) return 'manual';
  const result = await supabase.functions.invoke('apple-revoke', { body: { code } }).catch(() => null);
  return result && !result.error && isTrue(result.data, 'revoked') ? 'revoked' : 'manual';
}

// "Accedi con Google" on the website with Google's own button (Google Identity
// Services, 22/11): the sign-in happens on fantavalanga.com and Google shows our
// address (or, once the brand is verified, "FantaValanga") instead of the long
// Supabase address, which looked like a scam to Luca. The ID token Google gives is
// handed to Supabase. Needs EXPO_PUBLIC_GOOGLE_CLIENT_ID (public: the web client ID,
// GitHub secret GOOGLE_WEB_CLIENT_ID); without it the old redirect is used.
import type { SupabaseClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

import { currentLang } from '@/i18n/locale';

import { supabase } from './supabase';

export const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '';

export function googleButtonAvailable(): boolean {
  return Platform.OS === 'web' && GOOGLE_CLIENT_ID.length > 0 && typeof document !== 'undefined';
}

interface GoogleId {
  accounts: {
    id: {
      initialize(options: Record<string, unknown>): void;
      renderButton(element: HTMLElement, options: Record<string, unknown>): void;
    };
  };
}

let script: Promise<GoogleId> | null = null;
function loadGoogle(): Promise<GoogleId> {
  script ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://accounts.google.com/gsi/client';
    tag.async = true;
    tag.onload = () => resolve((window as unknown as { google: GoogleId }).google);
    tag.onerror = () => {
      script = null;
      reject(new Error('google script'));
    };
    document.head.appendChild(tag);
  });
  return script;
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Draws Google's button inside `element`; a tap signs in through Supabase.
 * `onError` is called when Google or Supabase refuse.
 */
export async function renderGoogleButton(element: HTMLElement, width: number, onError: () => void, client: SupabaseClient = supabase as unknown as SupabaseClient) {
  const google = await loadGoogle();
  const nonce = crypto.randomUUID();
  google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    nonce: await sha256Hex(nonce),
    use_fedcm_for_button: true,
    callback: async (response: { credential?: string }) => {
      if (!response.credential) return onError();
      const { error } = await client.auth.signInWithIdToken({ provider: 'google', token: response.credential, nonce });
      if (error) onError();
    },
  });
  google.accounts.id.renderButton(element, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    shape: 'pill',
    text: 'continue_with',
    logo_alignment: 'center',
    // Google's text in the app's language (Ladin has none at Google: Italian).
    locale: currentLang() === 'lld' ? 'it' : currentLang(),
    width: Math.min(400, Math.round(width)),
  });
}

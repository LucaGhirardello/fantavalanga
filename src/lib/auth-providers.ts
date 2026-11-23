// Which "sign in with…" providers are switched on in Supabase (Authentication →
// Providers). The app shows a button only for those, so a provider not set up
// yet never shows a button that does not work.

// No Facebook (Luca, 23/11): Google first, then Apple.
export type OAuthProvider = 'google' | 'apple';

let cache: Promise<OAuthProvider[]> | null = null;

export function enabledProviders(): Promise<OAuthProvider[]> {
  cache ??= (async () => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
    const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
    try {
      const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
      if (!response.ok) return [];
      const settings = (await response.json()) as { external?: Record<string, boolean> };
      return (['google', 'apple'] as const).filter((p) => settings.external?.[p] === true);
    } catch {
      return [];
    }
  })();
  return cache;
}

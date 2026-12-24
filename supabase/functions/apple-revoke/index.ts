// Sign in with Apple and account deletion (Apple TN3194; App Store guideline 5.1.1(v)).
//
// Before the iPhone app deletes an account that signed in with Apple, it opens Apple's
// sheet once more and sends the fresh authorization code here. This function swaps the
// code for the person's tokens at Apple and revokes them, so FantaValanga disappears from
// their "Sign in with Apple" apps. Nothing is stored: the code lives 5 minutes, the tokens
// only for these two calls.
//
// The app first sends { probe: true }: Apple's sheet opens only when the revocation can
// really happen (key set, Apple account). Otherwise the app tells the person how to
// remove FantaValanga in their Apple settings, the manual way Apple describes.
//
// Secrets (Supabase → Edge Functions → Secrets), set by Luca, never in the code or chat:
//   APPLE_TEAM_ID       the developer team (10 characters)
//   APPLE_KEY_ID        the "Sign in with Apple" key (10 characters)
//   APPLE_PRIVATE_KEY   the text of that key's .p8 file
//   APPLE_CLIENT_ID     optional, the iPhone app's bundle id (default com.fantavalanga.app)
//
// Called only by the iPhone app (no browser, so no CORS). verify_jwt is off in
// supabase/config.toml: the session token is checked here, by Supabase Auth itself.

import { appleIdentity, clientSecret, idTokenSubject } from './apple.ts';

const APPLE = 'https://appleid.apple.com';
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };

const reply = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A key the Auth API accepts on its "apikey" header (the public, publishable one). */
function publishableKey(req: Request): string {
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') ?? '{}') as Record<string, string>;
    const key = keys.default ?? Object.values(keys)[0];
    if (key) return key;
  } catch {
    // Not set or not JSON: the legacy key, or the one the app sent.
  }
  return Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
}

/** The signed-in user behind the request's session token, as Supabase Auth sees it. */
async function signedInUser(req: Request) {
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return null;
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: publishableKey(req) },
  });
  return res.ok ? await res.json() : null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply({ error: 'method not allowed' }, 405);
  try {
    const user = await signedInUser(req);
    if (!user?.id) return reply({ error: 'not signed in' }, 401);
    const appleId = appleIdentity(user);

    const teamId = Deno.env.get('APPLE_TEAM_ID') ?? '';
    const keyId = Deno.env.get('APPLE_KEY_ID') ?? '';
    const privateKey = Deno.env.get('APPLE_PRIVATE_KEY') ?? '';
    const clientId = Deno.env.get('APPLE_CLIENT_ID') || 'com.fantavalanga.app';
    const configured = teamId !== '' && keyId !== '' && privateKey !== '';

    const body = (await req.json().catch(() => ({}))) as { probe?: unknown; code?: unknown };
    if (body.probe === true) return reply({ ready: configured && appleId !== null });
    if (!configured) return reply({ revoked: false, reason: 'not_configured' }, 503);
    if (appleId === null) return reply({ revoked: false, reason: 'not_apple' }, 400);
    const code = body.code;
    if (typeof code !== 'string' || code.length < 10 || code.length > 4096) return reply({ error: 'bad code' }, 400);

    const secret = await clientSecret({ teamId, keyId, privateKey, clientId });

    // 1. The fresh authorization code for this person's tokens.
    const tokenRes = await fetch(`${APPLE}/auth/token`, {
      method: 'POST',
      headers: FORM,
      body: new URLSearchParams({ client_id: clientId, client_secret: secret, code, grant_type: 'authorization_code' }),
    });
    const tokens = (await tokenRes.json().catch(() => ({}))) as {
      refresh_token?: string;
      access_token?: string;
      id_token?: string;
      error?: string;
    };
    const token = tokens.refresh_token ?? tokens.access_token;
    if (!tokenRes.ok || !token) return reply({ revoked: false, reason: 'apple_token', apple: tokens.error ?? tokenRes.status }, 502);

    // The sheet uses the iPhone's Apple ID, which may not be this account's: then nothing
    // is revoked (it could be another FantaValanga account) and the app shows the manual way.
    if (idTokenSubject(tokens.id_token) !== appleId) return reply({ revoked: false, reason: 'other_apple_id' });

    // 2. Revoke them: Apple then removes FantaValanga from the person's apps.
    const revokeRes = await fetch(`${APPLE}/auth/revoke`, {
      method: 'POST',
      headers: FORM,
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        token,
        token_type_hint: tokens.refresh_token ? 'refresh_token' : 'access_token',
      }),
    });
    if (!revokeRes.ok) return reply({ revoked: false, reason: 'apple_revoke', apple: revokeRes.status }, 502);
    return reply({ revoked: true });
  } catch {
    // No details: they could carry parts of a request.
    return reply({ revoked: false, reason: 'error' }, 500);
  }
});

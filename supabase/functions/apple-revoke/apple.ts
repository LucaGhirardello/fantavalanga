// Small pieces of Sign in with Apple's REST API, with web-standard APIs only (WebCrypto,
// atob/btoa), so they run the same in the Edge Function (Deno) and in the tests (Node).

/** The Apple account behind a Supabase user: the "sub" of its Apple identity, if it has one. */
export function appleIdentity(user: {
  identities?: { provider?: string; id?: string; identity_data?: { sub?: unknown } | null }[] | null;
} | null): string | null {
  const identity = user?.identities?.find((i) => i.provider === 'apple');
  if (!identity) return null;
  const sub = identity.identity_data?.sub;
  return typeof sub === 'string' && sub ? sub : identity.id || null;
}

function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const encode = (text: string) => new TextEncoder().encode(text);

/**
 * The .p8 private key, however it was pasted into the secret: whole file, one line, or
 * with "\n" written out. Only the base64 body between the BEGIN/END lines counts.
 */
export function p8Body(privateKey: string): Uint8Array<ArrayBuffer> {
  const body = privateKey
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const binary = atob(body);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

/**
 * The client secret Apple asks for on /auth/token and /auth/revoke: a JWT signed (ES256)
 * with the "Sign in with Apple" key of the developer team, valid 5 minutes here.
 * https://developer.apple.com/documentation/accountorganizationaldatasharing/creating-a-client-secret
 */
export async function clientSecret(o: {
  teamId: string;
  keyId: string;
  privateKey: string;
  clientId: string;
  now?: number;
}): Promise<string> {
  const key = await crypto.subtle.importKey('pkcs8', p8Body(o.privateKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor((o.now ?? Date.now()) / 1000);
  const head = base64url(encode(JSON.stringify({ alg: 'ES256', kid: o.keyId })));
  const claims = base64url(encode(JSON.stringify({ iss: o.teamId, iat, exp: iat + 300, aud: 'https://appleid.apple.com', sub: o.clientId })));
  // WebCrypto gives the signature as r||s (64 bytes), which is exactly what a JWT wants.
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encode(`${head}.${claims}`));
  return `${head}.${claims}.${base64url(new Uint8Array(signature))}`;
}

/**
 * The "sub" (Apple account) of an id_token that Apple has just returned to us on
 * /auth/token. It comes straight from Apple over HTTPS, so its signature is not checked.
 */
export function idTokenSubject(idToken: string | undefined): string | null {
  const part = idToken?.split('.')[1];
  if (!part) return null;
  try {
    const padded = part.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (part.length % 4)) % 4);
    const sub = JSON.parse(atob(padded)).sub;
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

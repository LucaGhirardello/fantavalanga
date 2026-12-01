// Minimal App Store Connect API client with the team API key (ES256 token).
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { createPrivateKey, sign } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';

const keyPath = process.env.EXPO_ASC_API_KEY_PATH;
const keyId = process.env.EXPO_ASC_KEY_ID;
const issuer = process.env.EXPO_ASC_ISSUER_ID;
if (!keyPath || !keyId || !issuer) throw new Error('Missing EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID or EXPO_ASC_ISSUER_ID');
const privateKey = createPrivateKey(readFileSync(keyPath));

function token() {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'ES256', kid: keyId, typ: 'JWT' })}.${b64({ iss: issuer, iat: now, exp: now + 1200, aud: 'appstoreconnect-v1' })}`;
  const signature = sign('sha256', Buffer.from(unsigned), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  return `${unsigned}.${signature.toString('base64url')}`;
}

/** Calls the API; throws with Apple's own error text on failure. */
export async function asc(method, path, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${token()}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const detail = json.errors?.map((e) => `${e.code ?? ''} ${e.title}: ${e.detail}`).join('; ') ?? text;
    throw new Error(`${method} ${path}: ${res.status} ${detail}`);
  }
  return json;
}

export const BUNDLE_ID = 'com.fantavalanga.app';

/** The app record on App Store Connect, or undefined if not created yet. */
export async function findApp() {
  const body = await asc('GET', `/v1/apps?filter[bundleId]=${BUNDLE_ID}&fields[apps]=name,bundleId,sku`);
  return body.data?.find((a) => a.attributes.bundleId === BUNDLE_ID);
}

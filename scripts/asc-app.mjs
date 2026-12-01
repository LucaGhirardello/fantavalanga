// Looks up the app on App Store Connect with the API key (used by the "EAS build"
// workflow, action ios-setup) and prints its Apple ID (the number eas.json needs as
// submit.production.ios.ascAppId; not a secret). Reads nothing else, changes nothing.
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const BUNDLE_ID = 'com.fantavalanga.app';
const { EXPO_ASC_API_KEY_PATH: keyPath, EXPO_ASC_KEY_ID: keyId, EXPO_ASC_ISSUER_ID: issuer } = process.env;
if (!keyPath || !keyId || !issuer) throw new Error('Missing EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID or EXPO_ASC_ISSUER_ID');

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64({ alg: 'ES256', kid: keyId, typ: 'JWT' })}.${b64({ iss: issuer, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
const signature = sign('sha256', Buffer.from(unsigned), { key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
const token = `${unsigned}.${signature.toString('base64url')}`;

const res = await fetch(`https://api.appstoreconnect.apple.com/v1/apps?filter[bundleId]=${BUNDLE_ID}&fields[apps]=name,bundleId,sku`, {
  headers: { Authorization: `Bearer ${token}` },
});
const body = await res.json();
if (!res.ok) {
  console.log(`App Store Connect: ${res.status} ${body.errors?.map((e) => `${e.title}: ${e.detail}`).join('; ')}`);
  process.exit(1);
}
const app = body.data?.find((a) => a.attributes.bundleId === BUNDLE_ID);
if (app) console.log(`App Store Connect: app "${app.attributes.name}" (${BUNDLE_ID}, SKU ${app.attributes.sku}), Apple ID ${app.id}`);
else console.log(`App Store Connect: no app with ${BUNDLE_ID} yet (App → + → Nuova app).`);

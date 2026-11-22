// Links that open the app (L2): an invite link https://fantavalanga.com/join?code=…
// opens FantaValanga directly when it is installed (iPhone "universal links", Android
// "app links"); otherwise the site. The two files say which app may open them; they
// need the Apple Team ID and the SHA-256 of the Android signing certificate, given as
// GitHub secrets APPLE_TEAM_ID and ANDROID_CERT_SHA256 (comma-separated if more).
// Usage: npx tsx scripts/well-known.mjs dist
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2];
if (!dist) throw new Error('usage: well-known.mjs <dist>');
const APP_ID = 'com.fantavalanga.app';
const PATHS = ['/join', '/join/*'];
const team = (process.env.APPLE_TEAM_ID ?? '').trim();
const certs = (process.env.ANDROID_CERT_SHA256 ?? '').split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);

mkdirSync(join(dist, '.well-known'), { recursive: true });
if (team) {
  const aasa = { applinks: { details: [{ appIDs: [`${team}.${APP_ID}`], components: PATHS.map((p) => ({ '/': p })) }] } };
  writeFileSync(join(dist, '.well-known', 'apple-app-site-association'), JSON.stringify(aasa));
  console.log('apple-app-site-association written');
} else console.log('APPLE_TEAM_ID not set: no apple-app-site-association yet');
if (certs.length > 0) {
  const links = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: APP_ID, sha256_cert_fingerprints: certs } }];
  writeFileSync(join(dist, '.well-known', 'assetlinks.json'), JSON.stringify(links));
  console.log('assetlinks.json written');
} else console.log('ANDROID_CERT_SHA256 not set: no assetlinks.json yet');

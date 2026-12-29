// Demo account check for Apple's reviewers (25/12): is the demo account written on App
// Store Connect, on the App Store page (review details of each App Store version) and in
// TestFlight (beta review details), the one in the DEMO_* secrets, and does the app's
// sign-in accept it exactly as written there? Reads App Store Connect only, changes
// nothing there; it signs in to the demo account, like the "Demo account" workflow.
// Prints only yes/no and HTTP codes, never the values: the repository and its Actions
// logs are public.
//   node scripts/asc-review-login.mjs
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID, DEMO_EMAIL,
// DEMO_PASSWORD, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY.
import { asc, findApp } from './asc-api.mjs';

const url = process.env.SUPABASE_URL ?? '';
const anon = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
const secretEmail = process.env.DEMO_EMAIL ?? '';
const secretPassword = process.env.DEMO_PASSWORD ?? '';
if (!url || !anon) throw new Error('Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY');
if (!secretEmail || !secretPassword) throw new Error('Missing DEMO_EMAIL or DEMO_PASSWORD');

const yes = (value) => (value ? 'yes' : 'NO');

/** HTTP status of a password sign-in done as the app does it (email trimmed, lowercase). */
async function signIn(email, password) {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anon, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });
  return res.status;
}

/** What a reviewer copying the value could trip on, without saying what the value is. */
function shape(value) {
  const notes = [];
  if (value !== value.trim()) notes.push('spaces or line breaks at the ends');
  if (/\s/.test(value.trim())) notes.push('spaces inside');
  if (/[^\x20-\x7e]/.test(value.trim())) notes.push('characters outside plain ASCII');
  return notes.length ? notes.join(', ') : 'clean';
}

async function check(label, attributes) {
  console.log(`\n== ${label}`);
  if (!attributes) {
    console.log('  no review details');
    return;
  }
  const name = attributes.demoAccountName ?? '';
  const password = attributes.demoAccountPassword ?? '';
  console.log(`  demo account required: ${attributes.demoAccountRequired}`);
  console.log(
    `  name: present ${yes(name)}; same as DEMO_EMAIL ${yes(name === secretEmail)}; ` +
      `same ignoring case and ends ${yes(name.trim().toLowerCase() === secretEmail.trim().toLowerCase())}; ${shape(name)}`,
  );
  console.log(
    `  password: present ${yes(password)}; same as DEMO_PASSWORD ${yes(password === secretPassword)}; ` +
      `same ignoring ends ${yes(password.trim() === secretPassword.trim())}; same length ${yes(password.length === secretPassword.length)}; ${shape(password)}`,
  );
  if (name && password) {
    console.log(`  sign-in exactly as written there: HTTP ${await signIn(name, password)}`);
    if (password !== password.trim()) console.log(`  sign-in with the password's ends trimmed: HTTP ${await signIn(name, password.trim())}`);
  }
}

console.log('== Secrets DEMO_EMAIL / DEMO_PASSWORD');
console.log(`  email ${shape(secretEmail)}; password ${shape(secretPassword)}`);
console.log(`  sign-in with the secrets: HTTP ${await signIn(secretEmail, secretPassword)} (200 = accepted)`);

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');

const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
for (const version of versions) {
  const a = version.attributes;
  const review = await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
  await check(`App Store page, version ${a.versionString} (${a.appVersionState ?? a.appStoreState})`, review.data?.attributes);
}

const beta = await asc('GET', `/v1/apps/${app.id}/betaAppReviewDetail`).catch(() => ({ data: null }));
await check('TestFlight beta review', beta.data?.attributes);

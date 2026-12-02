// Public TestFlight link (02/12): anyone with the link installs the iPhone app, up to
// 10,000 people, after Apple's beta review of the first build (about a day).
//   node scripts/asc-beta.mjs status   → what is set (reads only; no phone or password printed)
//   node scripts/asc-beta.mjs setup    → test information, external group "Pubblico" with
//                                         the public link, latest valid build in it, sent to
//                                         Apple's beta review
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID; for setup also
// DEMO_EMAIL, DEMO_PASSWORD (demo account for the reviewers) and BETA_CONTACT_PHONE,
// BETA_CONTACT_FIRST, BETA_CONTACT_LAST, BETA_CONTACT_EMAIL (Apple calls only if needed).
import { asc, findApp } from './asc-api.mjs';

const GROUP = 'Pubblico';
const FEEDBACK_EMAIL = 'info@fantavalanga.com';
const DESCRIPTION =
  'FantaValanga è il fantasy game gratuito dello sci alpino: scegli 6 sciatori (3 donne e 3 uomini) con 100 fiocchi, nomina il capitano e sfida gli amici nelle leghe. Prova la versione beta e mandaci i tuoi commenti da TestFlight.';
const WHAT_TO_TEST = 'Iscrizione, scelta della squadra, capitano, leghe con gli amici e inviti, classifiche e calendario delle gare.';

const mode = process.argv[2] ?? 'status';
const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
const masked = (v) => (v ? 'set' : 'MISSING');

const detail = (await asc('GET', `/v1/apps/${app.id}/betaAppReviewDetail`)).data;
const locs = (await asc('GET', `/v1/apps/${app.id}/betaAppLocalizations`)).data;
const groups = (await asc('GET', `/v1/apps/${app.id}/betaGroups?fields[betaGroups]=name,isInternalGroup,publicLinkEnabled,publicLink,publicLinkLimit&limit=20`)).data;
const builds = (await asc('GET', `/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=1&fields[builds]=version,processingState,expired`)).data;
const latest = builds[0];

if (mode === 'status') {
  const a = detail.attributes;
  console.log(`Beta review contact: first ${masked(a.contactFirstName)}, last ${masked(a.contactLastName)}, phone ${masked(a.contactPhone)}, email ${masked(a.contactEmail)}`);
  console.log(`Demo account required: ${a.demoAccountRequired}; name ${masked(a.demoAccountName)}; password ${masked(a.demoAccountPassword)}`);
  console.log(`Localizations: ${locs.map((l) => `${l.attributes.locale} (feedback ${masked(l.attributes.feedbackEmail)}, description ${masked(l.attributes.description)})`).join(', ') || 'none'}`);
  for (const g of groups) console.log(`Group ${g.attributes.name}: ${g.attributes.isInternalGroup ? 'internal' : 'external'}${g.attributes.publicLinkEnabled ? `, public link ${g.attributes.publicLink}` : ''}`);
  if (latest) console.log(`Latest build: (${latest.attributes.version}) ${latest.attributes.processingState}`);
  const subs = await asc('GET', `/v1/betaAppReviewSubmissions?filter[build]=${latest?.id}`).catch(() => ({ data: [] }));
  for (const s of subs.data) console.log(`Beta review of the latest build: ${s.attributes.betaReviewState}`);
  process.exit(0);
}

if (mode !== 'setup') throw new Error('mode: status or setup');
const env = (k) => {
  const v = process.env[k]?.trim();
  if (!v) throw new Error(`Missing ${k}`);
  return v;
};

// 1. Test information for Apple's beta review.
await asc('PATCH', `/v1/betaAppReviewDetails/${detail.id}`, {
  data: {
    type: 'betaAppReviewDetails',
    id: detail.id,
    attributes: {
      contactFirstName: env('BETA_CONTACT_FIRST'),
      contactLastName: env('BETA_CONTACT_LAST'),
      contactPhone: env('BETA_CONTACT_PHONE'),
      contactEmail: env('BETA_CONTACT_EMAIL'),
      demoAccountRequired: true,
      demoAccountName: env('DEMO_EMAIL'),
      demoAccountPassword: env('DEMO_PASSWORD'),
      notes: 'Login: on the first screen tap «Hai una password?» and use the demo account. Free fantasy game on Alpine skiing, no purchases, no prizes.',
    },
  },
});
console.log('Beta review details saved');

// 2. Description and feedback email (Italian, and English as Apple may require it).
for (const locale of ['it', 'en-US']) {
  const existing = locs.find((l) => l.attributes.locale === locale);
  const attributes = { feedbackEmail: FEEDBACK_EMAIL, description: DESCRIPTION, marketingUrl: 'https://fantavalanga.com', privacyPolicyUrl: 'https://fantavalanga.com/privacy' };
  if (existing) await asc('PATCH', `/v1/betaAppLocalizations/${existing.id}`, { data: { type: 'betaAppLocalizations', id: existing.id, attributes } });
  else
    await asc('POST', '/v1/betaAppLocalizations', {
      data: { type: 'betaAppLocalizations', attributes: { ...attributes, locale }, relationships: { app: { data: { type: 'apps', id: app.id } } } },
    });
}
console.log('Test information saved');

// 3. External group with the public link.
let group = groups.find((g) => g.attributes.name === GROUP && !g.attributes.isInternalGroup);
if (!group) {
  group = (
    await asc('POST', '/v1/betaGroups', {
      data: {
        type: 'betaGroups',
        attributes: { name: GROUP, publicLinkEnabled: true, publicLinkLimitEnabled: false, feedbackEnabled: true },
        relationships: { app: { data: { type: 'apps', id: app.id } } },
      },
    })
  ).data;
  console.log(`Group "${GROUP}" created`);
} else if (!group.attributes.publicLinkEnabled) {
  group = (await asc('PATCH', `/v1/betaGroups/${group.id}`, { data: { type: 'betaGroups', id: group.id, attributes: { publicLinkEnabled: true } } })).data;
}

// 4. The latest valid build: what to test, into the group, to the beta review.
if (!latest || latest.attributes.processingState !== 'VALID') throw new Error('The latest build is not VALID yet');
const bl = (await asc('GET', `/v1/builds/${latest.id}/betaBuildLocalizations`)).data;
for (const locale of ['it', 'en-US']) {
  const existing = bl.find((l) => l.attributes.locale === locale);
  if (existing) await asc('PATCH', `/v1/betaBuildLocalizations/${existing.id}`, { data: { type: 'betaBuildLocalizations', id: existing.id, attributes: { whatsNew: WHAT_TO_TEST } } });
  else
    await asc('POST', '/v1/betaBuildLocalizations', {
      data: { type: 'betaBuildLocalizations', attributes: { locale, whatsNew: WHAT_TO_TEST }, relationships: { build: { data: { type: 'builds', id: latest.id } } } },
    });
}
await asc('POST', `/v1/betaGroups/${group.id}/relationships/builds`, { data: [{ type: 'builds', id: latest.id }] });
console.log(`Build (${latest.attributes.version}) added to "${GROUP}"`);
try {
  const sub = await asc('POST', '/v1/betaAppReviewSubmissions', { data: { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: latest.id } } } } });
  console.log(`Sent to Apple's beta review: ${sub.data.attributes.betaReviewState}`);
} catch (e) {
  console.log(`Beta review submission: ${e.message}`);
}
const fresh = (await asc('GET', `/v1/betaGroups/${group.id}?fields[betaGroups]=publicLink,publicLinkEnabled`)).data;
console.log(`Public link: ${fresh.attributes.publicLink ?? '(appears once Apple approves the build)'}`);

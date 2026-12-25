// Fills the public App Store page of version 1.0 (20/12) with the texts of
// docs/STORE-TESTI.md, using the App Store Connect key. It never submits for review and
// sets the release to MANUAL, so even after Apple's approval nothing goes public until
// Luca presses "Release" on App Store Connect.
//   node scripts/asc-store-fill.mjs [screenshotsDir]
// Fills: subtitle, privacy URL, category Sports, age rating answers, version texts
// (description, keywords, support URL, promotional text, copyright), review contact and
// demo account, latest valid build, free price, all countries, and (if screenshotsDir is
// given) the iPhone 6.9" screenshots, replacing the old ones.
// Left to Luca on App Store Connect (not in the API or his own answer): App Privacy
// labels, EU trader status (DSA), "user generated content" and "third-party content".
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID, DEMO_EMAIL,
// DEMO_PASSWORD, BETA_CONTACT_FIRST, BETA_CONTACT_LAST, BETA_CONTACT_PHONE, BETA_CONTACT_EMAIL.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { asc, findApp } from './asc-api.mjs';

const LOCALE = 'it';
const SUBTITLE = 'Il fanta dello sci alpino';
const PRIVACY_URL = 'https://fantavalanga.com/privacy';
const SUPPORT_URL = 'https://fantavalanga.com';
const MARKETING_URL = 'https://fantavalanga.com/scopri';
const COPYRIGHT = '2026 Luca Ghirardello';
const KEYWORDS = 'fantasy sci,fantasci,sci alpino,fanta,lega,amici,slalom,gigante,discesa,superg,neve,fantacalcio';
const PROMO = 'Fai la tua squadra di 6 sciatori, scegli il capitano e sfida gli amici nella tua lega, gara dopo gara della Coppa del Mondo. Gratis.';
const DESCRIPTION = `FantaValanga è il fantasy game gratuito dello sci alpino: segui le gare della Coppa del Mondo e sfida gli amici.

COME SI GIOCA
• Hai 100 fiocchi per comprare 6 sciatori: 3 donne e 3 uomini.
• Scegli il capitano: i suoi punti valgono doppio.
• Gli sciatori fanno punti con i risultati veri: piazzamento, rimonte, prime volte a punti, gare in casa.
• Prima di ogni giornata di gare puoi fare un cambio.

GIOCA CON GLI AMICI
• Crea una lega e invita gli amici con un link o un QR.
• Classifica della lega, classifica generale, classifica del mese e speciale Mondiali.
• La Super Lega: la classifica delle leghe.

SEMPRE AGGIORNATO
• Calendario con gli orari e dove vedere le gare.
• Punti quasi in diretta durante le gare.
• Avvisi prima della chiusura della squadra e quando arrivano i punti.
• In italiano, tedesco, ladino, francese, sloveno e inglese.

FantaValanga è un gioco gratuito tra appassionati, senza premi e senza acquisti. Non è collegato alla FIS né agli organizzatori delle gare.`;
// Apple asked for these answers in the Notes too (Guideline 2.1, 21/12/2026): docs/APPLE-REVIEW-RISPOSTA.md.
const REVIEW_NOTES = `Purpose and audience: FantaValanga is a free fantasy game about the Alpine Ski World Cup, for adult ski fans (mainly in Italy and the Alps). Players pick six real athletes (three men and three women) within a budget, choose a captain and score points automatically from the official race results; they can compete with friends in private leagues. There are no prizes, no betting, no ads and no purchases.

Access: sign in with the demo account in the App Review Information. On the login page tap "Have a password? Log in with email and password" ("Hai una password?" in Italian), then enter the demo email and password; the account already has a team and a league. The app follows the device language. Main tabs: Team, Standings (tap a team to open its card), Leagues (create or join with an invite code), Races (race calendar and results), Profile (account, language, notifications; account deletion under Profile → My account → Delete account).

External services: Supabase (database, authentication, file storage for team/league photos), Sign in with Apple, Google Sign-In, Brevo (sign-in emails), Apple Push Notification service via Expo (optional race notifications), Sentry (crash reports). Race results are public data from the FIS (International Ski Federation) website, imported automatically.

Regional differences: none. The app works the same in all regions; the interface is available in Italian, English, German, French, Slovenian and Ladin.

Protected material / regulated industry: not applicable. The app shows athletes' names, nationalities and public race results (factual sports data); it uses no athlete photos, no FIS logos or trademarks, and no betting or gambling.

In-App Purchase: none. The app is completely free.

User-generated content (Guideline 1.2): the only user content is team and league names and photos. Any player can report a name or photo from the team card ("Report name or photo"), and can block a player ("Block this player"), which immediately replaces that player's team name and photo, and those of the leagues they created, with neutral ones for the person who blocked; reporting stays available. Blocking also reports that team to the developer automatically. Reports and blocks reach the developer in an admin panel, with a push notification, where offensive names are replaced with neutral ones and photos are removed. Contact: the support link on the App Store page and the in-app feedback form.`;
// Age rating (Apple's 2025 questionnaire): nothing of the kind in the app. The two
// Team and league names and photos are seen by other players: user generated content
// (Luca, 20/12: yes; «Segnala» since build 14, «Blocca» since build 15).
const AGE = {
  advertising: false, alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gambling: false,
  gamblingSimulated: 'NONE', gunsOrOtherWeapons: 'NONE', healthOrWellnessTopics: false, lootBox: false,
  medicalOrTreatmentInformation: 'NONE', messagingAndChat: false, parentalControls: false,
  profanityOrCrudeHumor: 'NONE', ageAssurance: false, sexualContentGraphicAndNudity: 'NONE',
  sexualContentOrNudity: 'NONE', socialMedia: false, sharedLocation: false, datingAndRelationships: false,
  horrorOrFearThemes: 'NONE', matureOrSuggestiveThemes: 'NONE', unrestrictedWebAccess: false,
  violenceCartoonOrFantasy: 'NONE', violenceRealisticProlongedGraphicOrSadistic: 'NONE', violenceRealistic: 'NONE',
  userGeneratedContent: true,
};

async function step(title, fn) {
  try {
    console.log(`${title}: ${(await fn()) ?? 'ok'}`);
  } catch (e) {
    console.log(`${title}: FAILED (${e.message})`);
    process.exitCode = 1;
  }
}

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
const info = (await asc('GET', `/v1/apps/${app.id}/appInfos`)).data.find((i) => (i.attributes.state ?? i.attributes.appStoreState) !== 'READY_FOR_DISTRIBUTION');
const version = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&filter[appStoreState]=PREPARE_FOR_SUBMISSION,DEVELOPER_REJECTED,REJECTED,METADATA_REJECTED`)).data[0];
if (!info || !version) throw new Error('No editable app info or App Store version found');
console.log(`App ${app.id}, version ${version.attributes.versionString}`);

await step('Subtitle and privacy URL', async () => {
  const loc = (await asc('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data.find((l) => l.attributes.locale === LOCALE);
  await asc('PATCH', `/v1/appInfoLocalizations/${loc.id}`, { data: { type: 'appInfoLocalizations', id: loc.id, attributes: { subtitle: SUBTITLE, privacyPolicyUrl: PRIVACY_URL } } });
});

await step('Category Sports', () =>
  asc('PATCH', `/v1/appInfos/${info.id}`, { data: { type: 'appInfos', id: info.id, relationships: { primaryCategory: { data: { type: 'appCategories', id: 'SPORTS' } } } } }).then(() => undefined));

await step('Age rating answers', async () => {
  const decl = (await asc('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
  await asc('PATCH', `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: 'ageRatingDeclarations', id: decl.id, attributes: AGE } });
  return 'saved';
});

await step('Version: copyright and manual release', () =>
  asc('PATCH', `/v1/appStoreVersions/${version.id}`, { data: { type: 'appStoreVersions', id: version.id, attributes: { copyright: COPYRIGHT, releaseType: 'MANUAL' } } }).then(() => undefined));

let versionLoc;
await step('Version texts', async () => {
  versionLoc = (await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data.find((l) => l.attributes.locale === LOCALE);
  await asc('PATCH', `/v1/appStoreVersionLocalizations/${versionLoc.id}`, {
    data: { type: 'appStoreVersionLocalizations', id: versionLoc.id, attributes: { description: DESCRIPTION, keywords: KEYWORDS, supportUrl: SUPPORT_URL, marketingUrl: MARKETING_URL, promotionalText: PROMO } },
  });
});

await step('Build', async () => {
  const builds = (await asc('GET', `/v1/builds?filter[app]=${app.id}&filter[processingState]=VALID&sort=-uploadedDate&limit=1&fields[builds]=version`)).data;
  if (!builds.length) throw new Error('no valid build');
  await asc('PATCH', `/v1/appStoreVersions/${version.id}/relationships/build`, { data: { type: 'builds', id: builds[0].id } });
  return `(${builds[0].attributes.version}) attached`;
});

await step('Review contact, demo account and notes', async () => {
  const env = process.env;
  const attributes = {
    contactFirstName: env.BETA_CONTACT_FIRST, contactLastName: env.BETA_CONTACT_LAST, contactPhone: env.BETA_CONTACT_PHONE,
    contactEmail: env.BETA_CONTACT_EMAIL, demoAccountName: env.DEMO_EMAIL, demoAccountPassword: env.DEMO_PASSWORD,
    demoAccountRequired: true, notes: REVIEW_NOTES,
  };
  if (Object.values(attributes).some((v) => v === undefined || v === '')) throw new Error('missing BETA_CONTACT_* or DEMO_* secret');
  const existing = await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
  if (existing.data) await asc('PATCH', `/v1/appStoreReviewDetails/${existing.data.id}`, { data: { type: 'appStoreReviewDetails', id: existing.data.id, attributes } });
  else await asc('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } } } });
});

await step('Price: free', async () => {
  const points = (await asc('GET', `/v1/apps/${app.id}/appPricePoints?filter[territory]=ITA&limit=200&fields[appPricePoints]=customerPrice`)).data;
  const free = points.find((p) => Number(p.attributes.customerPrice) === 0);
  if (!free) throw new Error('no free price point');
  await asc('POST', '/v1/appPriceSchedules', {
    data: {
      type: 'appPriceSchedules',
      relationships: {
        app: { data: { type: 'apps', id: app.id } },
        baseTerritory: { data: { type: 'territories', id: 'ITA' } },
        manualPrices: { data: [{ type: 'appPrices', id: '${free}' }] },
      },
    },
    included: [{ type: 'appPrices', id: '${free}', attributes: { startDate: null }, relationships: { appPricePoint: { data: { type: 'appPricePoints', id: free.id } } } }],
  });
});

await step('Countries: all', async () => {
  const territories = (await asc('GET', '/v1/territories?limit=200')).data;
  const local = territories.map((t) => ({ type: 'territoryAvailabilities', id: `\${t-${t.id}}` }));
  await asc('POST', '/v2/appAvailabilities', {
    data: {
      type: 'appAvailabilities',
      attributes: { availableInNewTerritories: true },
      relationships: { app: { data: { type: 'apps', id: app.id } }, territoryAvailabilities: { data: local } },
    },
    included: territories.map((t, i) => ({ ...local[i], attributes: { available: true }, relationships: { territory: { data: { type: 'territories', id: t.id } } } })),
  });
  return `${territories.length} countries`;
});

const shotsDir = process.argv[2];
if (shotsDir && versionLoc) {
  await step('iPhone screenshots', async () => {
    const files = readdirSync(shotsDir).filter((f) => f.endsWith('.png')).sort();
    if (!files.length) throw new Error(`no PNG in ${shotsDir}`);
    const sets = (await asc('GET', `/v1/appStoreVersionLocalizations/${versionLoc.id}/appScreenshotSets`)).data;
    let set = sets.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_67');
    if (set) {
      for (const old of (await asc('GET', `/v1/appScreenshotSets/${set.id}/appScreenshots?limit=20`)).data) await asc('DELETE', `/v1/appScreenshots/${old.id}`);
    } else {
      set = (await asc('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: versionLoc.id } } } } })).data;
    }
    for (const file of files) {
      const bytes = readFileSync(join(shotsDir, file));
      const shot = (await asc('POST', '/v1/appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName: file, fileSize: bytes.length }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations) {
        const res = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])), body: bytes.subarray(op.offset, op.offset + op.length) });
        if (!res.ok) throw new Error(`upload of ${file}: ${res.status}`);
      }
      await asc('PATCH', `/v1/appScreenshots/${shot.id}`, { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(bytes).digest('hex') } } });
      console.log(`  ${file} uploaded`);
    }
    return `${files.length} screenshots`;
  });
}

console.log('\nNot submitted for review. Left to Luca on App Store Connect: App Privacy labels, EU trader status (DSA).');

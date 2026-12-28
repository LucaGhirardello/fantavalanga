// App Store page readiness (18/12): what the public App Store release still needs.
// Reads only, changes nothing. Prints, for the iPhone app on App Store Connect:
// the App Store version and its state, attached build, texts per language, screenshots,
// category, age rating, review contact and demo account (masked), price and countries.
// Not in Apple's API, so check by hand: App Privacy labels and the EU trader (DSA) status.
//   node scripts/asc-store.mjs
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';

const masked = (v) => (v ? 'set' : 'MISSING');
const short = (v) => (v ? `"${String(v).slice(0, 60)}${String(v).length > 60 ? '…' : ''}"` : 'MISSING');

/** Runs one check; an API error is printed instead of stopping the others. */
async function step(title, fn) {
  console.log(`\n== ${title}`);
  try {
    await fn();
  } catch (e) {
    console.log(`  (could not read: ${e.message})`);
  }
}

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
console.log(`App ${app.attributes.name} (${app.id})`);

await step('App info (name, subtitle, privacy URL, category, age rating)', async () => {
  const infos = (await asc('GET', `/v1/apps/${app.id}/appInfos`)).data;
  for (const info of infos) {
    console.log(`  App info ${info.id}: state ${info.attributes.state ?? info.attributes.appStoreState ?? '?'}`);
    const locs = (await asc('GET', `/v1/appInfos/${info.id}/appInfoLocalizations`)).data;
    for (const l of locs) {
      const a = l.attributes;
      console.log(`  [${a.locale}] name ${short(a.name)}, subtitle ${short(a.subtitle)}, privacy URL ${short(a.privacyPolicyUrl)}`);
    }
    const cat = await asc('GET', `/v1/appInfos/${info.id}/primaryCategory`).catch(() => ({ data: null }));
    console.log(`  Primary category: ${cat.data?.id ?? 'MISSING'}`);
    const age = await asc('GET', `/v1/appInfos/${info.id}/ageRatingDeclaration`).catch((e) => ({ error: e.message }));
    if (age.error) console.log(`  Age rating: could not read (${age.error})`);
    else {
      const a = age.data?.attributes ?? {};
      const unanswered = Object.entries(a).filter(([, v]) => v === null).map(([k]) => k);
      console.log(`  Age rating questions: ${Object.keys(a).length} total, ${unanswered.length} unanswered${unanswered.length ? `: ${unanswered.join(', ')}` : ''}`);
    }
  }
});

await step('Content rights', async () => {
  const a = (await asc('GET', `/v1/apps/${app.id}?fields[apps]=contentRightsDeclaration,primaryLocale`)).data.attributes;
  console.log(`  Content rights declaration: ${a.contentRightsDeclaration ?? 'MISSING'}; primary language ${a.primaryLocale}`);
});

await step('Price and countries', async () => {
  const sched = await asc('GET', `/v1/apps/${app.id}/appPriceSchedule?include=manualPrices,baseTerritory`).catch((e) => ({ error: e.message }));
  if (sched.error) console.log(`  Price: could not read (${sched.error})`);
  else console.log(`  Price schedule: ${sched.data ? 'set' : 'MISSING'}; manual prices ${sched.included?.filter((i) => i.type === 'appPrices').length ?? 0}; base territory ${sched.included?.find((i) => i.type === 'territories')?.id ?? '?'}`);
  const avail = await asc('GET', `/v1/apps/${app.id}/appAvailabilityV2`).catch((e) => ({ error: e.message }));
  if (avail.error) console.log(`  Availability: could not read (${avail.error})`);
  else {
    console.log(`  Availability: ${avail.data ? 'set' : 'MISSING'}; new countries automatically: ${avail.data?.attributes?.availableInNewTerritories}`);
    if (avail.data) {
      const terr = await asc('GET', `/v2/appAvailabilities/${avail.data.id}/territoryAvailabilities?limit=200&fields[territoryAvailabilities]=available`).catch(() => ({ data: [] }));
      console.log(`  Countries available: ${terr.data.filter((t) => t.attributes.available).length} of ${terr.data.length}`);
    }
  }
});

await step('App Store versions', async () => {
  const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
  if (!versions.length) console.log('  No App Store version yet (create "1.0" on App Store Connect, or with the API)');
  for (const v of versions) {
    const a = v.attributes;
    console.log(`\n  Version ${a.versionString}: ${a.appVersionState ?? a.appStoreState}; release ${a.releaseType}; copyright ${short(a.copyright)}`);
    const build = await asc('GET', `/v1/appStoreVersions/${v.id}/build`).catch(() => ({ data: null }));
    console.log(`  Build attached: ${build.data ? `(${build.data.attributes.version}) ${build.data.attributes.processingState}` : 'NONE'}`);
    const review = await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
    const r = review.data?.attributes;
    console.log(r
      ? `  Review contact: first ${masked(r.contactFirstName)}, last ${masked(r.contactLastName)}, phone ${masked(r.contactPhone)}, email ${masked(r.contactEmail)}; demo required ${r.demoAccountRequired}, name ${masked(r.demoAccountName)}, password ${masked(r.demoAccountPassword)}; notes ${masked(r.notes)}`
      : '  Review details: MISSING');
    const locs = (await asc('GET', `/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data;
    for (const l of locs) {
      const la = l.attributes;
      console.log(`  [${la.locale}] description ${masked(la.description)}, keywords ${masked(la.keywords)}, support URL ${short(la.supportUrl)}, promo ${masked(la.promotionalText)}`);
      const sets = (await asc('GET', `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets`)).data;
      if (!sets.length) console.log('    Screenshots: NONE');
      for (const s of sets) {
        const shots = (await asc('GET', `/v1/appScreenshotSets/${s.id}/appScreenshots?limit=20`)).data;
        console.log(`    Screenshots ${s.attributes.screenshotDisplayType}: ${shots.length}`);
      }
    }
  }
});

await step('Review submissions', async () => {
  const subs = (await asc('GET', `/v1/reviewSubmissions?filter[app]=${app.id}&limit=5`)).data;
  if (!subs.length) console.log('  None yet');
  for (const s of subs) console.log(`  ${s.id}: ${s.attributes.state} (${s.attributes.submittedDate ?? 'not submitted'})`);
});

// Whether the public App Store already shows the app (Apple's public lookup, no key needed):
// after the release it can take up to 24 hours.
await step('Public App Store (Italy)', async () => {
  const res = await fetch(`https://itunes.apple.com/lookup?id=${app.id}&country=it`);
  const found = (await res.json()).results?.[0];
  console.log(found ? `  Visible: "${found.trackName}" ${found.version}, ${found.trackViewUrl?.split('?')[0]}` : '  Not visible yet');
});

console.log('\nCheck by hand on App Store Connect (not in the API): App Privacy labels (docs/STORE-TESTI.md section 5) and, for the EU, the trader status (Business → DSA).');

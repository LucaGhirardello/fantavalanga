// App Review notes only (26/12): writes REVIEW_NOTES (scripts/asc-review-text.mjs) to the
// App Review Information of the App Store version being prepared, and prints where the
// review submissions stand. Changes nothing else and never submits for review.
//   node scripts/asc-review-notes.mjs
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';
import { REVIEW_NOTES } from './asc-review-text.mjs';

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');

const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
for (const v of versions) console.log(`Version ${v.attributes.versionString}: ${v.attributes.appVersionState ?? v.attributes.appStoreState}`);

const editable = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'];
const version = versions.find((v) => editable.includes(v.attributes.appStoreState));
if (!version) throw new Error('No editable App Store version');
const detail = (await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data;
if (!detail) throw new Error('No App Review Information yet: run store-fill first');
await asc('PATCH', `/v1/appStoreReviewDetails/${detail.id}`, { data: { type: 'appStoreReviewDetails', id: detail.id, attributes: { notes: REVIEW_NOTES } } });
console.log(`Notes saved on version ${version.attributes.versionString}: ${REVIEW_NOTES.length} characters`);

const submissions = (await asc('GET', `/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&limit=10`)).data;
console.log(`\nReview submissions (${submissions.length}):`);
for (const s of submissions) {
  const a = s.attributes;
  console.log(`  ${s.id}: ${a.state}; submitted ${a.submittedDate ?? '-'}`);
  const items = await asc('GET', `/v1/reviewSubmissions/${s.id}/items?include=appStoreVersion`).catch((e) => ({ data: [], error: e.message }));
  if (items.error) console.log(`    items: could not read (${items.error})`);
  for (const item of items.data) {
    const vid = item.relationships?.appStoreVersion?.data?.id;
    const v = versions.find((x) => x.id === vid);
    console.log(`    item ${item.attributes.state}${v ? `: version ${v.attributes.versionString}` : ''}`);
  }
}

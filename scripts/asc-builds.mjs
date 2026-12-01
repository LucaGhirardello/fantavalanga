// Lists the latest iPhone builds Apple has for the app, with their processing state,
// and the latest build uploads (used by the "iOS upload" workflow, mode builds).
// Reads only. Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
console.log(`App ${app.attributes.name} (${app.id})`);

const builds = await asc('GET', `/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=5&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&include=preReleaseVersion&fields[preReleaseVersions]=version`);
const versions = Object.fromEntries((builds.included ?? []).map((v) => [v.id, v.attributes.version]));
console.log(`\nBuilds (${builds.data.length}):`);
for (const b of builds.data) {
  const v = versions[b.relationships?.preReleaseVersion?.data?.id] ?? '?';
  console.log(`  ${v} (${b.attributes.version})  ${b.attributes.processingState}  uploaded ${b.attributes.uploadedDate}${b.attributes.expired ? '  EXPIRED' : ''}`);
}

const uploads = await asc('GET', `/v1/apps/${app.id}/buildUploads?limit=5`);
console.log(`\nBuild uploads (${uploads.data.length}):`);
for (const u of uploads.data) {
  const s = u.attributes.state ?? {};
  console.log(`  ${u.attributes.cfBundleShortVersionString} (${u.attributes.cfBundleVersion})  ${s.state}  created ${u.attributes.createdDate}`);
  for (const k of ['errors', 'warnings']) for (const d of s[k] ?? []) console.log(`    ${k}: ${d.code} ${d.description}`);
}

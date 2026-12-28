// Puts the approved App Store version on sale (28/12/2026, Luca: "Si pubblica"): the same as
// «Pubblica questa versione» in App Store Connect for a version with manual release. It changes
// nothing unless exactly one iOS version is «Pending Developer Release» with the expected build.
//   node scripts/asc-release.mjs
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';

const EXPECTED_BUILD = '15';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stateOf = (attributes) => attributes.appVersionState ?? attributes.appStoreState;

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
for (const v of versions) {
  console.log(`version ${v.attributes.versionString}: ${stateOf(v.attributes)} (store state ${v.attributes.appStoreState}), release ${v.attributes.releaseType}`);
}
const pending = versions.filter((v) => stateOf(v.attributes) === 'PENDING_DEVELOPER_RELEASE');
if (pending.length !== 1) throw new Error(`Expected one version waiting for release, found ${pending.length}`);
const version = pending[0];
const name = `version ${version.attributes.versionString}`;

const build = (await asc('GET', `/v1/appStoreVersions/${version.id}/build`)).data;
console.log(`${name}: build ${build?.attributes.version ?? 'none'}`);
if (build?.attributes.version !== EXPECTED_BUILD) throw new Error(`Expected build ${EXPECTED_BUILD} on the ${name}`);

await asc('POST', '/v1/appStoreVersionReleaseRequests', {
  data: {
    type: 'appStoreVersionReleaseRequests',
    relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } } },
  },
});
console.log(`Release requested for the ${name}`);

// Apple then processes the version for the App Store; it can take up to 24 hours to show.
let state = 'PENDING_DEVELOPER_RELEASE';
for (let i = 0; i < 12 && state === 'PENDING_DEVELOPER_RELEASE'; i++) {
  await sleep(10000);
  state = stateOf((await asc('GET', `/v1/appStoreVersions/${version.id}`)).data.attributes);
}
console.log(`${name} now: ${state}`);

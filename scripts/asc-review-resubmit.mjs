// Sends the App Store version back to App Review after "Unresolved Issues" (26/12/2026): the
// same as «Resubmit to App Review» in App Store Connect. It first checks that the version
// carries the expected build, the current notes (asc-review-text.mjs) and the screen
// recording (asc-review-video.mjs), and changes nothing if any of them is missing.
// The release stays manual: even after Apple's approval nothing goes on sale by itself.
//   node scripts/asc-review-resubmit.mjs
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
import { asc, findApp } from './asc-api.mjs';
import { RECORDING_NAME, REVIEW_NOTES } from './asc-review-text.mjs';

const EXPECTED_BUILD = '15';
const normalize = (text) => (text ?? '').replace(/\r\n/g, '\n').trim();

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
const editable = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'];
const version = versions.find((v) => editable.includes(v.attributes.appStoreState));
if (!version) throw new Error('No App Store version waiting to be sent back to review');
const name = `version ${version.attributes.versionString}`;

// Checks before anything changes.
const build = (await asc('GET', `/v1/appStoreVersions/${version.id}/build`)).data;
console.log(`${name}: ${version.attributes.appStoreState}, build ${build?.attributes.version ?? 'none'}, release ${version.attributes.releaseType}`);
if (build?.attributes.version !== EXPECTED_BUILD) throw new Error(`Expected build ${EXPECTED_BUILD} on the version`);
const detail = (await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data;
if (normalize(detail?.attributes.notes) !== normalize(REVIEW_NOTES)) {
  throw new Error('The notes for App Review are not the current ones: run review-notes first');
}
const attachments = (await asc('GET', `/v1/appStoreReviewDetails/${detail.id}/appStoreReviewAttachments`)).data;
const recording = attachments.find((a) => a.attributes.fileName === RECORDING_NAME);
console.log(`Notes: current (${REVIEW_NOTES.length} characters); recording: ${recording?.attributes.assetDeliveryState?.state ?? 'missing'}`);
if (recording?.attributes.assetDeliveryState?.state !== 'COMPLETE') throw new Error('The screen recording is not attached yet: run review-video first');

const submissions = (await asc('GET', `/v1/apps/${app.id}/reviewSubmissions?filter[platform]=IOS&limit=10`)).data;
const unresolved = submissions.filter((s) => s.attributes.state === 'UNRESOLVED_ISSUES');
if (unresolved.length !== 1) throw new Error(`Expected one submission with unresolved issues, found ${unresolved.length}`);
const submission = unresolved[0];
const items = (await asc('GET', `/v1/reviewSubmissions/${submission.id}/items?include=appStoreVersion`)).data;
for (const item of items) {
  console.log(`Item ${item.id}: ${item.attributes.state}, version id ${item.relationships?.appStoreVersion?.data?.id ?? '-'}`);
}
const rejected = items.filter((i) => i.attributes.state === 'REJECTED');
if (rejected.length !== 1 || rejected[0].relationships?.appStoreVersion?.data?.id !== version.id) {
  throw new Error(`Expected exactly the ${name} as rejected item`);
}

// Resubmit: the rejected item is marked resolved, then the submission goes back to App Review.
await asc('PATCH', `/v1/reviewSubmissionItems/${rejected[0].id}`, {
  data: { type: 'reviewSubmissionItems', id: rejected[0].id, attributes: { resolved: true } },
});
console.log(`Item for the ${name} marked as resolved`);
await asc('PATCH', `/v1/reviewSubmissions/${submission.id}`, {
  data: { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } },
});
const after = (await asc('GET', `/v1/reviewSubmissions/${submission.id}`)).data.attributes;
console.log(`Submission ${submission.id}: ${after.state}; submitted ${after.submittedDate ?? '-'}`);

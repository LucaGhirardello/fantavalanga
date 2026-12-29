// Screen recording for App Review (26/12/2026): attaches it to the App Review Information of
// the App Store version being prepared (App Store Connect → App Review Information →
// Attachment). The repository is public, so the recording never enters it in clear:
//  1. this run makes a one-time key pair (scripts/review-video-crypto.mjs) and publishes only
//     the public half, as the commit status "review-video/<run id>";
//  2. the sender pushes the recording encrypted to that key (scripts/review-video-encrypt.mjs),
//     alone, on a new branch "review-video-<run id>";
//  3. this run decrypts it in memory and uploads it to Apple.
// The log shows only names, sizes and states, and the private key ends with the run.
// Never submits for review.
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID, GITHUB_TOKEN (statuses: write),
// GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_RUN_ID.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { asc, findApp } from './asc-api.mjs';
import { RECORDING_NAME } from './asc-review-text.mjs';
import { decryptWith, newRecipient } from './review-video-crypto.mjs';

const WAIT_MINUTES = 25;

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPOSITORY = process.env.GITHUB_REPOSITORY;
const GITHUB_SHA = process.env.GITHUB_SHA;
const GITHUB_RUN_ID = process.env.GITHUB_RUN_ID;
const branch = `review-video-${GITHUB_RUN_ID}`;
const context = `review-video/${GITHUB_RUN_ID}`;

async function commitStatus(state, description) {
  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPOSITORY}/statuses/${GITHUB_SHA}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' },
    body: JSON.stringify({ state, context, description }),
  });
  if (!res.ok) throw new Error(`Commit status: ${res.status} ${await res.text()}`);
}

async function main() {
  // The version and its App Review Information first, so a problem shows before the wait.
  const app = await findApp();
  if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
  const versions = (await asc('GET', `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=5`)).data;
  const editable = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'];
  const version = versions.find((v) => editable.includes(v.attributes.appStoreState));
  if (!version) throw new Error('No editable App Store version');
  const detail = (await asc('GET', `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data;
  if (!detail) throw new Error('No App Review Information yet');

  const before = (await asc('GET', `/v1/appStoreReviewDetails/${detail.id}/appStoreReviewAttachments`)).data;
  console.log(`Version ${version.attributes.versionString}: ${before.length} attachment(s) for App Review`);
  for (const a of before) {
    console.log(`  ${a.attributes.fileName} (${a.attributes.fileSize} bytes): ${a.attributes.assetDeliveryState?.state}`);
  }
  const same = before.filter((a) => a.attributes.fileName === RECORDING_NAME);
  if (same.some((a) => a.attributes.assetDeliveryState?.state === 'COMPLETE')) {
    console.log(`${RECORDING_NAME} is already attached: nothing to do`);
    return;
  }

  // 1. One-time key; only the public half leaves this run.
  const recipient = newRecipient();
  await commitStatus('pending', `x25519 ${recipient.publicKey}`);
  console.log(`Public key published as commit status "${context}"; waiting for branch ${branch}`);

  // 2. The encrypted recording.
  let arrived = false;
  for (let i = 0; i < (WAIT_MINUTES * 60) / 5 && !arrived; i++) {
    arrived = execFileSync('git', ['ls-remote', 'origin', `refs/heads/${branch}`], { encoding: 'utf8' }).trim() !== '';
    if (!arrived) await sleep(5000);
  }
  if (!arrived) throw new Error(`Branch ${branch} did not arrive within ${WAIT_MINUTES} minutes`);
  execFileSync('git', ['fetch', '--depth', '1', 'origin', branch], { stdio: 'ignore' });
  const blob = execFileSync('git', ['show', 'FETCH_HEAD:review-video.bin'], { maxBuffer: 200 * 1024 * 1024 });
  const video = decryptWith(recipient, blob);
  if (video.subarray(4, 8).toString('latin1') !== 'ftyp') throw new Error('The decrypted file is not an MP4 video');
  console.log(`Recording received and decrypted: ${video.length} bytes`);

  // 3. Upload to Apple: reservation, parts, commit, processing.
  for (const a of same) {
    await asc('DELETE', `/v1/appStoreReviewAttachments/${a.id}`);
    console.log(`Removed an unfinished earlier upload of ${RECORDING_NAME}`);
  }
  const reservation = (
    await asc('POST', '/v1/appStoreReviewAttachments', {
      data: {
        type: 'appStoreReviewAttachments',
        attributes: { fileName: RECORDING_NAME, fileSize: video.length },
        relationships: { appStoreReviewDetail: { data: { type: 'appStoreReviewDetails', id: detail.id } } },
      },
    })
  ).data;
  const operations = reservation.attributes.uploadOperations ?? [];
  for (const op of operations) {
    const headers = Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value]));
    const res = await fetch(op.url, { method: op.method, headers, body: video.subarray(op.offset, op.offset + op.length) });
    if (!res.ok) throw new Error(`Upload of the part at byte ${op.offset} failed: HTTP ${res.status}`);
  }
  console.log(`Uploaded in ${operations.length} part(s)`);
  const md5 = createHash('md5').update(video).digest('hex');
  await asc('PATCH', `/v1/appStoreReviewAttachments/${reservation.id}`, {
    data: { type: 'appStoreReviewAttachments', id: reservation.id, attributes: { uploaded: true, sourceFileChecksum: md5 } },
  });

  let state = 'UPLOAD_COMPLETE';
  let errors = [];
  for (let i = 0; i < 60 && !['COMPLETE', 'FAILED'].includes(state); i++) {
    await sleep(5000);
    const attributes = (await asc('GET', `/v1/appStoreReviewAttachments/${reservation.id}`)).data.attributes;
    state = attributes.assetDeliveryState?.state;
    errors = attributes.assetDeliveryState?.errors ?? [];
  }
  const why = errors.map((e) => `${e.code}: ${e.description}`).join('; ');
  console.log(`${RECORDING_NAME}: ${state}${why ? ` (${why})` : ''}`);
  if (state !== 'COMPLETE') throw new Error(`Apple did not finish processing the recording: ${state}`);
  await commitStatus('success', `attachment ${state}`);
}

try {
  await main();
} catch (error) {
  await commitStatus('error', String(error.message).slice(0, 130)).catch(() => {});
  throw error;
}

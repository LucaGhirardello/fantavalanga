// Uploads an .ipa to App Store Connect (then TestFlight) through Apple's Build Upload
// API, from Linux, without Xcode or EAS Submit. Used by the "iOS upload" workflow.
// Usage: node scripts/asc-upload.mjs <file.ipa> <version> <buildNumber>
// Env: EXPO_ASC_API_KEY_PATH, EXPO_ASC_KEY_ID, EXPO_ASC_ISSUER_ID.
// Steps: create the build upload, reserve the file, PUT its parts where Apple says,
// mark it uploaded, then wait for Apple's processing (COMPLETE or FAILED).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

import { asc, findApp } from './asc-api.mjs';

const [file, version, buildNumber] = process.argv.slice(2);
if (!file || !version || !buildNumber) throw new Error('Usage: asc-upload.mjs <file.ipa> <version> <buildNumber>');
const bytes = readFileSync(file);

const app = await findApp();
if (!app) throw new Error('No app on App Store Connect for this bundle identifier');
console.log(`App ${app.attributes.name} (${app.id}); build ${version} (${buildNumber}), ${bytes.length} bytes`);

const upload = await asc('POST', '/v1/buildUploads', {
  data: {
    type: 'buildUploads',
    attributes: { cfBundleShortVersionString: version, cfBundleVersion: buildNumber, platform: 'IOS' },
    relationships: { app: { data: { type: 'apps', id: app.id } } },
  },
});
const uploadId = upload.data.id;
console.log(`Build upload ${uploadId} created`);

const reserved = await asc('POST', '/v1/buildUploadFiles', {
  data: {
    type: 'buildUploadFiles',
    attributes: { assetType: 'ASSET', fileName: basename(file), fileSize: bytes.length, uti: 'com.apple.ipa' },
    relationships: { buildUpload: { data: { type: 'buildUploads', id: uploadId } } },
  },
});
const fileId = reserved.data.id;
const operations = reserved.data.attributes.uploadOperations ?? [];
console.log(`File ${fileId} reserved: ${operations.length} part(s) to send`);

for (const [i, op] of operations.entries()) {
  const part = bytes.subarray(op.offset ?? 0, (op.offset ?? 0) + (op.length ?? bytes.length));
  const headers = Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value]));
  const res = await fetch(op.url, { method: op.method ?? 'PUT', headers, body: part });
  if (!res.ok) throw new Error(`part ${i + 1}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  if ((i + 1) % 10 === 0 || i + 1 === operations.length) console.log(`  sent ${i + 1}/${operations.length}`);
}

// The docs do not say whether the checksum is required nor which algorithms it takes:
// try without, then with an MD5 of the whole file, and print Apple's answer each time.
const md5 = createHash('md5').update(bytes).digest('hex');
const variants = [{ uploaded: true }, { uploaded: true, sourceFileChecksums: { file: { algorithm: 'MD5', hash: md5 } } }];
for (const [i, attributes] of variants.entries()) {
  try {
    await asc('PATCH', `/v1/buildUploadFiles/${fileId}`, { data: { type: 'buildUploadFiles', id: fileId, attributes } });
    break;
  } catch (error) {
    console.log(`commit attempt ${i + 1}: ${error.message}`);
    if (i === variants.length - 1) throw error;
  }
}
console.log('File marked as uploaded; Apple is processing it');

const started = Date.now();
while (Date.now() - started < 25 * 60_000) {
  await new Promise((resolve) => setTimeout(resolve, 30_000));
  const { data } = await asc('GET', `/v1/buildUploads/${uploadId}`);
  const state = data.attributes.state ?? {};
  const details = ['errors', 'warnings', 'infos'].flatMap((k) => (state[k] ?? []).map((d) => `${k}: ${d.code} ${d.description}`));
  console.log(`${new Date().toISOString().slice(11, 16)} ${state.state}${details.length ? `\n  ${details.join('\n  ')}` : ''}`);
  if (state.state === 'COMPLETE') {
    console.log('Done: the build is on App Store Connect and will appear in TestFlight.');
    process.exit(0);
  }
  if (state.state === 'FAILED') process.exit(1);
}
console.log('Still processing after 25 minutes: check TestFlight later.');

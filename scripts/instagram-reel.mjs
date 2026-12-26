// Posts one reel on Instagram through the same Meta API as scripts/social-publish.ts
// (https://developers.facebook.com/documentation/instagram-platform/content-publishing).
// Never twice: it stops if the profile already has a post with the same caption.
//
// Env: INSTAGRAM_TOKEN, INSTAGRAM_PUBLISH ("on" to really post), RAW_BASE (public URL of the
// folder with reel.mp4 and copertina.jpg: Instagram fetches them), REEL_DIR (that folder here).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://graph.facebook.com/v25.0';
const ACCOUNT = 'fantavalanga'; // never post on another account the token may reach
const { INSTAGRAM_TOKEN, INSTAGRAM_PUBLISH, RAW_BASE, REEL_DIR } = process.env;
if (!INSTAGRAM_TOKEN || !RAW_BASE || !REEL_DIR) throw new Error('INSTAGRAM_TOKEN, RAW_BASE and REEL_DIR are needed');

async function call(path, params, method = 'POST') {
  const body = new URLSearchParams({ ...params, access_token: INSTAGRAM_TOKEN });
  const res = method === 'POST' ? await fetch(`${API}${path}`, { method, body }) : await fetch(`${API}${path}?${body}`);
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(`Instagram ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

const same = (a, b) => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();
const caption = readFileSync(join(REEL_DIR, 'didascalia.txt'), 'utf8').trim();

const { data } = await call('/me/assigned_instagram_accounts', { fields: 'id,username' }, 'GET');
const account = data?.find((a) => a.username === ACCOUNT)?.id;
if (!account) throw new Error(`The token does not reach @${ACCOUNT}`);

const posted = async () => {
  const media = await call(`/${account}/media`, { fields: 'id,caption,permalink,media_product_type', limit: '25' }, 'GET');
  return media.data.find((m) => same(m.caption ?? '', caption));
};
const before = await posted();
if (before) {
  console.log(`Already posted: ${before.permalink}`);
  process.exit(0);
}
for (const file of ['reel.mp4', 'copertina.jpg']) {
  const res = await fetch(`${RAW_BASE}/${file}`, { method: 'HEAD' });
  if (!res.ok) throw new Error(`${file} is not public: ${res.status}`);
  console.log(file, res.headers.get('content-type'), res.headers.get('content-length'));
}
if (INSTAGRAM_PUBLISH !== 'on') {
  console.log('INSTAGRAM_PUBLISH is not "on": nothing posted.');
  process.exit(0);
}

const { id: container } = await call(`/${account}/media`, {
  media_type: 'REELS',
  video_url: `${RAW_BASE}/reel.mp4`,
  cover_url: `${RAW_BASE}/copertina.jpg`,
  caption,
  share_to_feed: 'true',
});
let status = '';
for (let i = 0; i < 20 && status !== 'FINISHED'; i++) {
  await new Promise((r) => setTimeout(r, 30_000));
  const state = await call(`/${container}`, { fields: 'status_code,status' }, 'GET');
  status = state.status_code;
  console.log(status);
  if (status === 'ERROR' || status === 'EXPIRED') throw new Error(`Video refused: ${state.status}`);
}
if (status !== 'FINISHED') throw new Error('The video is not ready after 10 minutes: nothing posted');

// Published once, never retried: after an unclear answer the profile says what happened.
const failure = await call(`/${account}/media_publish`, { creation_id: container }).then(() => null, (e) => e);
await new Promise((r) => setTimeout(r, 10_000));
const after = await posted();
if (!after) throw failure ?? new Error('Published, but not on the profile yet: check by hand before running again');
console.log(`Posted: ${after.permalink} (${after.media_product_type})`);

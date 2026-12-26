// Posts the presentation reel on TikTok and YouTube through Buffer (https://developers.buffer.com).
// Never twice: it skips a channel where Buffer already has a post with the same text.
// Env: BUFFER_API_KEY, REEL_DIR (folder with reel.mp4, tiktok.txt and youtube.txt).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const { BUFFER_API_KEY: KEY, REEL_DIR } = process.env;
if (!KEY || !REEL_DIR) throw new Error('BUFFER_API_KEY and REEL_DIR are needed');

const TARGETS = [
  {
    service: 'tiktok',
    name: 'fantavalanga',
    metadata: { tiktok: { isBrandOrganic: true, isBrandedContent: false } }, // promotes our own game
    video: { thumbnailOffset: 7000 }, // cover: the logo with «Il fantasy dello sci alpino»
  },
  {
    service: 'youtube',
    name: 'FantaValanga',
    metadata: {
      youtube: { title: 'Come funziona FantaValanga, il fanta sullo sci', categoryId: '17', type: 'short', privacy: 'public', madeForKids: false },
    },
  },
];

async function gql(query, variables) {
  const res = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) throw new Error(`Buffer ${res.status}: ${json.errors?.map((e) => e.message).join('; ')}`);
  return json.data;
}
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const plain = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Uploads the video in one request and returns the id of Buffer's asset. */
async function upload(organizationId) {
  const bytes = readFileSync(join(REEL_DIR, 'reel.mp4'));
  const meta = { filename: 'reel-fantavalanga.mp4', organizationId };
  const res = await fetch('https://uploads.buffer.com/uploads', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KEY}`,
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(bytes.length),
      'Upload-Metadata': Object.entries(meta).map(([k, v]) => `${k} ${Buffer.from(v).toString('base64')}`).join(','),
      'Content-Type': 'application/offset+octet-stream',
    },
    body: bytes,
  });
  const text = await res.text();
  if (res.status !== 201) throw new Error(`Upload ${res.status}: ${text.slice(0, 300)}`);
  const json = JSON.parse(text);
  const id = json.id ?? json.asset?.id;
  if (!id) throw new Error(`Upload: no asset id among ${Object.keys(json)}`);
  return id;
}

const { account } = await gql('{ account { organizations { id } } }');
if (account.organizations.length !== 1) throw new Error('Expected one Buffer organization');
const organizationId = account.organizations[0].id;
const { channels } = await gql('query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isDisconnected isLocked } }', { o: organizationId });

let failed = false;
for (const target of TARGETS) {
  try {
    const channel = channels.find((c) => c.service === target.service && c.name === target.name);
    if (!channel || channel.isDisconnected || channel.isLocked) throw new Error('channel not connected');
    const text = readFileSync(join(REEL_DIR, `${target.service}.txt`), 'utf8').trim();
    const list = () =>
      gql(
        'query($o: OrganizationId!, $c: [ChannelId!]) { posts(first: 50, input: { organizationId: $o, filter: { channelIds: $c } }) { edges { node { id text status externalLink error { message } } } } }',
        { o: organizationId, c: [channel.id] },
      ).then((d) => d.posts.edges.map((e) => e.node));

    let post = (await list()).find((p) => plain(p.text) === plain(text) && p.status !== 'error');
    if (post) console.log(`${target.service}: already in Buffer (${post.status})`);
    else {
      const asset = await upload(organizationId);
      const { createPost } = await gql(
        'mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }',
        {
          i: {
            channelId: channel.id,
            text,
            mode: 'shareNow',
            schedulingType: 'automatic',
            needsApproval: false,
            assets: [{ video: { id: asset, ...(target.video && { metadata: target.video }) } }],
            metadata: target.metadata,
          },
        },
      );
      if (!createPost.post) throw new Error(createPost.message ?? createPost.__typename);
      post = createPost.post;
    }
    for (let i = 0; i < 24 && !['sent', 'error'].includes(post.status); i++) {
      await wait(10);
      post = (await list()).find((p) => p.id === post.id) ?? post;
    }
    console.log(`${target.service}: ${post.status} ${post.externalLink ?? ''} ${post.error?.message ?? ''}`);
    if (post.status !== 'sent') failed = true;
  } catch (e) {
    failed = true;
    console.log(`${target.service}: ${e.message}`);
  }
}
if (failed) process.exit(1);

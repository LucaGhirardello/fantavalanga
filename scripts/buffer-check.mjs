// Read-only: which social channels the Buffer key reaches, and the fields Buffer's API
// (https://developers.buffer.com) takes for a video post. Posts nothing.
const KEY = process.env.BUFFER_API_KEY;
if (!KEY) throw new Error('BUFFER_API_KEY is missing');

async function gql(query) {
  const res = await fetch('https://api.buffer.com', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ query }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) throw new Error(`Buffer ${res.status}: ${json.errors?.map((e) => e.message).join('; ')}`);
  return json.data;
}

const { account } = await gql('{ account { organizations { id } } }');
for (const { id } of account.organizations) {
  const { channels } = await gql(`{ channels(input: { organizationId: "${id}" }) { name service type isDisconnected isLocked } }`);
  console.log(`Channels: ${channels.length}`);
  for (const c of channels) console.log(JSON.stringify(c));
}

const type = (t) => (t.name ?? `${t.kind}(${type(t.ofType)})`);
for (const name of ['CreatePostInput', 'ShareMode', 'AssetInput', 'VideoAssetInput', 'VideoAssetMetadataInput', 'PostInputMetaData', 'TikTokPostMetadataInput', 'YoutubePostMetadataInput', 'YoutubePrivacy', 'Post', 'PostStatus']) {
  const { __type: t } = await gql(`{ __type(name: "${name}") { inputFields { name type { kind name ofType { kind name ofType { kind name ofType { kind name } } } } } fields { name } enumValues { name } } }`).catch((e) => ({ __type: { error: e.message } }));
  console.log(name, t?.error ?? JSON.stringify(t?.inputFields?.map((f) => `${f.name}: ${type(f.type)}`) ?? (t?.fields ?? t?.enumValues)?.map((f) => f.name)));
}

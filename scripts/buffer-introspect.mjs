const KEY = process.env.BUFFER_API_KEY;
async function gql(query) {
  const res = await fetch('https://api.buffer.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ query }) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.errors) throw new Error(`Buffer ${res.status}: ${json.errors?.map((e) => e.message).join('; ')}`);
  return json.data;
}
const type = (t) => (t.name ?? `${t.kind}(${type(t.ofType)})`);
for (const name of ['ImageAssetInput', 'ImageMetadataInput', 'ImageAssetMetadataInput', 'VideoMetadataInput', 'TikTokPostMetadataInput', 'SchedulingType', 'PostType', 'Mutation', 'Post', 'DeletePostInput']) {
  const { __type: t } = await gql(`{ __type(name: "${name}") { inputFields { name type { kind name ofType { kind name ofType { kind name ofType { kind name } } } } } fields { name args { name } } enumValues { name } } }`).catch((e) => ({ __type: { error: e.message } }));
  console.log(name, t?.error ?? JSON.stringify(t?.inputFields?.map((f) => `${f.name}: ${type(f.type)}`) ?? t?.enumValues?.map((f) => f.name) ?? t?.fields?.map((f) => `${f.name}(${f.args.map((a) => a.name)})`)));
}

// TikTok and YouTube publishing of the social kits through Buffer (Luca, 26/12/2026: TikTok
// with the vertical picture, YouTube only vertical videos (Shorts), at most one a day).
// Instagram does not go through Buffer: see src/social/publish.ts.
// API: https://developers.buffer.com (GraphQL at api.buffer.com, files through uploads.buffer.com).

/** The two Buffer channels of FantaValanga; never post on another channel the key may reach. */
export const BUFFER_CHANNELS = { tiktok: 'fantavalanga', youtube: 'FantaValanga' } as const;
export type BufferService = keyof typeof BUFFER_CHANNELS;

/** What was done for a kit on one channel, kept in the kit's buffer.json. */
export type BufferMark = { post?: string; skipped?: string; at: string };
export type BufferMarks = Partial<Record<BufferService, BufferMark>>;

/** The calendar day (YYYY-MM-DD) of a moment, in Rome: "one Short a day" means Luca's day. */
export function romeDay(at: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
}

/** A YouTube title from a caption: its first line, without < and > (refused), at most 100 characters. */
export function youtubeTitle(caption: string): string {
  const first = caption.split('\n').map((l) => l.trim()).find(Boolean) ?? 'FantaValanga';
  const clean = first.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  return clean.length <= 100 ? clean : `${clean.slice(0, 99).trimEnd()}…`;
}

/** Whether a Short may go out today: at most one a day. lastDay: Rome day of the last Short. */
export function shortAllowed(now: Date, lastDay: string | null): boolean {
  return lastDay !== romeDay(now);
}

/** The channels still to do for a kit. */
export function servicesToDo(marks: BufferMarks): BufferService[] {
  return (Object.keys(BUFFER_CHANNELS) as BufferService[]).filter((s) => !marks[s]);
}

// ---- Client --------------------------------------------------------------------------------

export class BufferClient {
  constructor(private readonly key: string) {}

  async gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const res = await fetch('https://api.buffer.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.key}` },
      body: JSON.stringify({ query, variables }),
    });
    const json = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
    if (!res.ok || json.errors || !json.data) throw new Error(`Buffer ${res.status}: ${json.errors?.map((e) => e.message).join('; ') ?? 'no data'}`);
    return json.data;
  }

  /** The only organization of the account. */
  async organization(): Promise<string> {
    const { account } = await this.gql<{ account: { organizations: { id: string }[] } }>('{ account { organizations { id } } }');
    if (account.organizations.length !== 1) throw new Error('Expected one Buffer organization');
    return account.organizations[0].id;
  }

  /** The id of FantaValanga's channel on a service, checked to be connected. */
  async channel(organizationId: string, service: BufferService): Promise<string> {
    const { channels } = await this.gql<{ channels: { id: string; name: string; service: string; isDisconnected: boolean; isLocked: boolean }[] }>(
      'query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service isDisconnected isLocked } }',
      { o: organizationId },
    );
    const c = channels.find((x) => x.service === service && x.name === BUFFER_CHANNELS[service]);
    if (!c || c.isDisconnected || c.isLocked) throw new Error(`Buffer: ${service} @${BUFFER_CHANNELS[service]} is not connected`);
    return c.id;
  }

  /** Uploads a file in one request (tus) and returns the id of Buffer's asset. */
  async upload(organizationId: string, bytes: Uint8Array, filename: string): Promise<string> {
    const meta = { filename, organizationId };
    const res = await fetch('https://uploads.buffer.com/uploads', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.key}`,
        'Tus-Resumable': '1.0.0',
        'Upload-Length': String(bytes.length),
        'Upload-Metadata': Object.entries(meta).map(([k, v]) => `${k} ${Buffer.from(v).toString('base64')}`).join(','),
        'Content-Type': 'application/offset+octet-stream',
      },
      body: bytes as unknown as BodyInit,
    });
    const text = await res.text();
    if (res.status !== 201) throw new Error(`Buffer upload ${res.status}: ${text.slice(0, 300)}`);
    const json = JSON.parse(text) as { id?: string; asset?: { id?: string } };
    const id = json.id ?? json.asset?.id;
    if (!id) throw new Error('Buffer upload: no asset id');
    return id;
  }

  async createPost(input: Record<string, unknown>): Promise<{ id: string; status: string }> {
    const { createPost } = await this.gql<{ createPost: { __typename: string; post?: { id: string; status: string }; message?: string } }>(
      'mutation($i: CreatePostInput!) { createPost(input: $i) { __typename ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }',
      { i: input },
    );
    if (!createPost.post) throw new Error(`Buffer createPost: ${createPost.message ?? createPost.__typename}`);
    return createPost.post;
  }

  async post(organizationId: string, channelId: string, id: string) {
    const { posts } = await this.gql<{ posts: { edges: { node: { id: string; status: string; externalLink: string | null; error: { message: string } | null } }[] } }>(
      'query($o: OrganizationId!, $c: [ChannelId!]) { posts(first: 50, input: { organizationId: $o, filter: { channelIds: $c } }) { edges { node { id status externalLink error { message } } } } }',
      { o: organizationId, c: [channelId] },
    );
    return posts.edges.map((e) => e.node).find((p) => p.id === id) ?? null;
  }
}

// Posts the due social kits on TikTok (the vertical picture, storia.png) and YouTube (a vertical
// video made from it, as a Short, at most one a day) through Buffer: Luca, 26/12/2026.
// The kits due are the same as Instagram's (src/social/publish.ts); each channel is marked in
// <kit>/buffer.json so nothing goes out twice.
//
//   tsx scripts/social-buffer.ts               posts the kits due now; only with BUFFER_PUBLISH=on,
//                                              otherwise it checks the channels and says what it would post
//   tsx scripts/social-buffer.ts --proof <id> [service]  makes Buffer drafts of one kit for Luca to look at:
//                                              never published, marks nothing
//
// Env: KIT_DIR (checkout of the social-kit branch's social folder), BUFFER_API_KEY, SUPABASE url +
// secret key (round locks), BUFFER_PUBLISH. Needs ffmpeg for the Short.
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { BufferClient, romeDay, servicesToDo, shortAllowed, youtubeTitle, type BufferMarks, type BufferService } from '../src/social/buffer';
import { instagramCaption, kitsToPost, type KitFolder } from '../src/social/publish';

const KIT_DIR = process.env.KIT_DIR ?? 'kit/social';
const LAST_SHORT = join(KIT_DIR, 'youtube-ultimo-short.txt');
const LIVE = process.env.BUFFER_PUBLISH === 'on';
const SHORT_SECONDS = 8;

const marksOf = (id: string): BufferMarks => {
  const f = join(KIT_DIR, id, 'buffer.json');
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as BufferMarks) : {};
};

function madeAt(id: string): Date {
  const out = execFileSync('git', ['-C', dirname(KIT_DIR), 'log', '--diff-filter=A', '--format=%cI', '--', `${KIT_DIR.split('/').pop()}/${id}/testi.md`], { encoding: 'utf8' }).trim().split('\n').pop();
  return out ? new Date(out) : new Date();
}

async function dueKits(): Promise<string[]> {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase url and secret key are needed');
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.from('rounds').select('number, lock_at');
  if (error) throw error;
  const locks = new Map<number, string | null>((data ?? []).map((r) => [r.number as number, r.lock_at as string | null]));
  const kits: KitFolder[] = (existsSync(KIT_DIR) ? readdirSync(KIT_DIR) : [])
    .filter((id) => existsSync(join(KIT_DIR, id, 'testi.md')))
    .map((id) => ({ id, madeAt: madeAt(id), published: servicesToDo(marksOf(id)).length === 0 }));
  return kitsToPost(new Date(), kits, locks);
}

/** A vertical video from the story picture: a slow push-in, silent audio track (YouTube likes one). */
function makeShort(picture: string, out: string) {
  const frames = SHORT_SECONDS * 30;
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-loop', '1', '-i', picture,
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', `[0]scale=2160:3840,zoompan=z='1+0.04*on/${frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30,format=yuv420p[v]`,
    '-map', '[v]', '-map', '1', '-t', String(SHORT_SECONDS),
    '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', out,
  ]);
}

type Ctx = { buffer: BufferClient; org: string; channels: Record<BufferService, string> };

async function send(ctx: Ctx, id: string, service: BufferService, draft: boolean) {
  const dir = join(KIT_DIR, id);
  const caption = instagramCaption(readFileSync(join(dir, 'testi.md'), 'utf8'));
  if (!caption) throw new Error('no usable caption');
  const base = {
    channelId: ctx.channels[service],
    text: caption,
    needsApproval: false,
    schedulingType: 'automatic',
    // A proof is a draft scheduled a year ahead: it can never go out by itself.
    ...(draft ? { saveToDraft: true, mode: 'customScheduled', dueAt: new Date(Date.now() + 365 * 86_400_000).toISOString() } : { mode: 'shareNow' }),
  };
  if (service === 'tiktok') {
    const asset = await ctx.buffer.upload(ctx.org, readFileSync(join(dir, 'storia.png')), `${id}.png`);
    const alt = caption.split('\n')[0];
    return ctx.buffer.createPost({
      ...base,
      assets: [{ image: { id: asset, metadata: { altText: alt } } }],
      metadata: { tiktok: { title: youtubeTitle(caption).slice(0, 90), isBrandOrganic: true, isBrandedContent: false, isAiGenerated: false } },
    });
  }
  const video = join(dir, 'short.mp4');
  makeShort(join(dir, 'storia.png'), video);
  const asset = await ctx.buffer.upload(ctx.org, readFileSync(video), `${id}.mp4`);
  return ctx.buffer.createPost({
    ...base,
    assets: [{ video: { id: asset } }],
    metadata: { youtube: { title: youtubeTitle(caption), categoryId: '17', type: 'short', privacy: 'public', madeForKids: false, isAiGenerated: false } },
  });
}

async function main() {
  const key = process.env.BUFFER_API_KEY;
  if (!key) return console.log('No BUFFER_API_KEY secret: nothing sent to TikTok or YouTube.');
  const buffer = new BufferClient(key);
  const org = await buffer.organization();
  // Checked at every run, also with nothing to post: a broken connection shows before it is needed.
  const channels = { tiktok: await buffer.channel(org, 'tiktok'), youtube: await buffer.channel(org, 'youtube') };
  console.log('Buffer fine: TikTok and YouTube connected.');
  const ctx: Ctx = { buffer, org, channels };

  const proof = process.argv.indexOf('--proof');
  if (proof >= 0) {
    const id = process.argv[proof + 1];
    const only = process.argv[proof + 2] as BufferService | undefined;
    for (const s of only ? [only] : (['tiktok', 'youtube'] as const)) {
      const p = await send(ctx, id, s, true);
      console.log(`${id}: ${s} draft ${p.id} (${p.status})`);
    }
    return;
  }

  const due = await dueKits();
  if (due.length === 0) return console.log('Nothing to post on TikTok or YouTube.');
  let failed = 0;
  for (const id of due) {
    const marks = marksOf(id);
    for (const s of servicesToDo(marks)) {
      const now = new Date();
      if (s === 'youtube' && !shortAllowed(now, existsSync(LAST_SHORT) ? readFileSync(LAST_SHORT, 'utf8').trim() : null)) {
        marks.youtube = { skipped: 'one Short a day', at: now.toISOString() };
        console.log(`${id}: youtube skipped, a Short already went out today`);
        continue;
      }
      if (!LIVE) {
        console.log(`${id}: would post on ${s} (BUFFER_PUBLISH is not "on")`);
        continue;
      }
      try {
        const p = await send(ctx, id, s, false);
        marks[s] = { post: p.id, at: now.toISOString() };
        if (s === 'youtube') writeFileSync(LAST_SHORT, romeDay(now));
        console.log(`${id}: sent to ${s} (${p.id}, ${p.status})`);
      } catch (e) {
        failed++;
        console.error(`${id}: ${s}: ${(e as Error).message}`);
      }
    }
    if (LIVE) writeFileSync(join(KIT_DIR, id, 'buffer.json'), JSON.stringify(marks, null, 2));
  }
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Posts the due social kits on Instagram by itself (Luca, 25/12/2026), through Meta's
// official API (Instagram API with Unified Login, the only one new apps get; content publishing):
// https://developers.facebook.com/documentation/instagram-platform/content-publishing
//
//   tsx scripts/social-publish.ts --prepare   picks the kits due now (src/social/publish.ts),
//                                             makes post.jpg for each (Instagram takes JPEG
//                                             only) and lists them in <kit dir>/../da-pubblicare.txt
//   tsx scripts/social-publish.ts --publish   posts the listed kits, after the workflow pushed
//                                             post.jpg (Instagram fetches the picture by URL)
//
// Env: KIT_DIR (folder of the kits, a checkout of the social-kit branch), RAW_BASE (public URL
// of that folder), SUPABASE url + secret key (round locks), INSTAGRAM_TOKEN (system user token,
// never expires), and INSTAGRAM_PUBLISH=on to really post: otherwise it only checks the token
// and says what it would post.
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

import { instagramAccountId, instagramCaption, kitsToPost, type KitFolder } from '../src/social/publish';

const KIT_DIR = process.env.KIT_DIR ?? 'kit/social';
const LIST = join(dirname(KIT_DIR), 'da-pubblicare.txt');
const API = 'https://graph.facebook.com/v25.0';
const ACCOUNT = 'fantavalanga'; // never post on another account the token may reach
const LIVE = process.env.INSTAGRAM_PUBLISH === 'on';

function madeAt(id: string): Date {
  // First commit of the kit's texts on the social-kit branch; a kit not committed yet is new.
  const out = execFileSync('git', ['-C', dirname(KIT_DIR), 'log', '--diff-filter=A', '--format=%cI', '--', `${KIT_DIR.split('/').pop()}/${id}/testi.md`], { encoding: 'utf8' }).trim().split('\n').pop();
  return out ? new Date(out) : new Date();
}

async function prepare() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase url and secret key are needed');
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await db.from('rounds').select('number, lock_at');
  if (error) throw error;
  const locks = new Map<number, string | null>((data ?? []).map((r) => [r.number as number, r.lock_at as string | null]));
  const kits: KitFolder[] = (existsSync(KIT_DIR) ? readdirSync(KIT_DIR) : [])
    .filter((id) => existsSync(join(KIT_DIR, id, 'testi.md')))
    .map((id) => ({ id, madeAt: madeAt(id), published: existsSync(join(KIT_DIR, id, 'pubblicato.json')) }));
  const due = kitsToPost(new Date(), kits, locks);
  for (const id of due) {
    const dir = join(KIT_DIR, id);
    // Always from the current picture: the kit may have been made again since the last run.
    await sharp(join(dir, 'post.png')).flatten({ background: '#0E2240' }).jpeg({ quality: 92 }).toFile(join(dir, 'post.jpg'));
  }
  writeFileSync(LIST, due.join('\n'));
  console.log(due.length ? `Due now: ${due.join(', ')}` : 'No kit to post now.');
}

async function call(path: string, params: Record<string, string>, method: 'GET' | 'POST' = 'POST') {
  const body = new URLSearchParams({ ...params, access_token: process.env.INSTAGRAM_TOKEN ?? '' });
  const res = method === 'POST' ? await fetch(`${API}${path}`, { method, body }) : await fetch(`${API}${path}?${body}`);
  const json = (await res.json()) as Record<string, unknown> & { error?: { message?: string } };
  if (!res.ok || json.error) throw new Error(`Instagram ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

async function publish() {
  const due = existsSync(LIST) ? readFileSync(LIST, 'utf8').split('\n').filter(Boolean) : [];
  if (!process.env.INSTAGRAM_TOKEN) return console.log(`No INSTAGRAM_TOKEN secret: would post ${due.join(', ') || 'nothing'}.`);
  // Checked at every run, also with nothing to post: a broken token shows before it is needed.
  const { data } = await call('/me/assigned_instagram_accounts', { fields: 'id,username' }, 'GET');
  const account = instagramAccountId(data, ACCOUNT);
  if (!account) throw new Error(`The token does not reach the Instagram account @${ACCOUNT}`);
  console.log(`Instagram token fine: @${ACCOUNT}.`);
  if (due.length === 0) return console.log('Nothing to post.');
  const base = process.env.RAW_BASE;
  if (!base) throw new Error('RAW_BASE is needed');
  let failed = 0;
  for (const id of due) {
    const caption = instagramCaption(readFileSync(join(KIT_DIR, id, 'testi.md'), 'utf8'));
    if (!caption) {
      console.log(`${id}: no usable Instagram caption, skipped`);
      continue;
    }
    const image = `${base}/${id}/post.jpg`;
    if (!LIVE) {
      console.log(`${id}: would post ${image} (INSTAGRAM_PUBLISH is not "on")\n${caption}\n`);
      continue;
    }
    try {
      const container = (await call(`/${account}/media`, { image_url: image, caption })).id as string;
      // Meta advises checking the container about once a minute, for at most 5 minutes.
      for (let i = 0; i < 10; i++) {
        const { status_code } = await call(`/${container}`, { fields: 'status_code' }, 'GET');
        if (status_code === 'FINISHED') break;
        if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error(`container ${status_code}`);
        await new Promise((r) => setTimeout(r, 30_000));
      }
      const media = (await call(`/${account}/media_publish`, { creation_id: container })).id as string;
      writeFileSync(join(KIT_DIR, id, 'pubblicato.json'), JSON.stringify({ instagram: media, at: new Date().toISOString() }, null, 2));
      console.log(`${id}: posted on Instagram (${media})`);
    } catch (e) {
      failed++;
      console.error(`${id}: ${(e as Error).message}`);
    }
  }
  if (failed) process.exit(1);
}

(process.argv.includes('--publish') ? publish() : prepare()).catch((e) => {
  console.error(e);
  process.exit(1);
});

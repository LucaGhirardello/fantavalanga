// Athlete photos from Wikimedia Commons (decided by Luca, 06/11/2026). Weekly on
// GitHub Actions ("Athlete photos"), or by hand with `npm run photos`.
//   1. athletes in automatic mode with a FIS competitor ID (filled by the FIS import);
//   2. Wikidata: the item with that ID (P2772) and its image (P18);
//   3. Commons: thumbnail, author, license, file page;
//   4. square 256×256 JPEG in Supabase Storage (bucket athlete-photos) and the
//      credits on the athlete. Unchanged files are skipped.
// No photos from FIS or other sources. Admin choices (manual / removed) are kept.
// Options: --force (redo every photo), --dry-run --ids 190231,106332 --out DIR
// (only downloads and crops, into DIR, without the database).

import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { Database } from '@/lib/database.types';
import { PHOTO_BUCKET } from '@/photos/commons';
import { must } from '@/sync/recompute';

import { commonsCredits, sleep, squarePhoto, wikidataImages } from './photos-lib';

const args = process.argv.slice(2);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const log: string[] = [];
const note = (line: string) => {
  log.push(line);
  console.log(line);
};

async function dryRun() {
  const ids = (option('--ids') ?? '').split(',').filter(Boolean);
  const out = option('--out') ?? 'photos-test';
  mkdirSync(out, { recursive: true });
  const images = await wikidataImages(ids);
  const credits = await commonsCredits([...new Set(images.values())]);
  for (const id of ids) {
    const file = images.get(id);
    const c = file ? credits.get(file) : undefined;
    if (!file || !c) {
      note(`${id}: no photo${file ? ` (${file}: no usable license or format)` : ''}`);
      continue;
    }
    writeFileSync(join(out, `${id}.jpg`), await squarePhoto(c.thumbUrl));
    note(`${id}: ${c.file} · ${c.author} · ${c.license} · ${c.pageUrl}`);
    await sleep(500);
  }
}

async function main() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // On GitHub Actions the variables come from the repository secrets.
  }
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
  const db = createClient<Database>(url, key, { auth: { persistSession: false } });
  const force = args.includes('--force');

  const run = must(await db.from('sync_runs').insert({ summary: { kind: 'photos' } }).select('id').single(), 'start run');
  try {
    const athletes = must(
      await db
        .from('athletes')
        .select('id, first_name, last_name, fis_competitor_id, photo_mode, photo_file, photo_path')
        .eq('photo_mode', 'auto')
        .not('fis_competitor_id', 'is', null)
        .range(0, 1999),
      'read athletes',
    );
    note(`photos: ${athletes.length} athletes with a FIS competitor ID in automatic mode`);
    const images = await wikidataImages(athletes.map((a) => a.fis_competitor_id!));
    note(`photos: ${images.size} with an image on Wikidata`);
    const credits = await commonsCredits([...new Set(images.values())]);

    let added = 0;
    let unchanged = 0;
    let removed = 0;
    for (const athlete of athletes) {
      const name = `${athlete.first_name} ${athlete.last_name}`;
      const file = images.get(athlete.fis_competitor_id!);
      const c = file ? credits.get(file) : undefined;

      if (!file || !c) {
        // No (usable) image any more on Wikidata: back to the initials.
        if (athlete.photo_path) {
          await db.storage.from(PHOTO_BUCKET).remove([athlete.photo_path]);
          must(
            await db
              .from('athletes')
              .update({ photo_path: null, photo_file: null, photo_author: null, photo_license: null, photo_license_url: null, photo_page_url: null, photo_updated_at: new Date().toISOString() })
              .eq('id', athlete.id),
            'clear photo',
          );
          removed++;
          note(`  - ${name}: photo removed (no longer on Wikidata)`);
        }
        if (file && !c) note(`  ! ${name}: ${file} has no usable license or format`);
        continue;
      }
      if (!force && athlete.photo_file === c.file && athlete.photo_path) {
        unchanged++;
        continue;
      }

      const jpeg = await squarePhoto(c.thumbUrl);
      const path = `${athlete.id}/${createHash('sha1').update(jpeg).digest('hex').slice(0, 10)}.jpg`;
      const upload = await db.storage
        .from(PHOTO_BUCKET)
        .upload(path, jpeg, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: true });
      if (upload.error) throw new Error(`upload ${name}: ${upload.error.message}`);
      must(
        await db
          .from('athletes')
          .update({
            photo_path: path,
            photo_file: c.file,
            photo_author: c.author,
            photo_license: c.license,
            photo_license_url: c.licenseUrl,
            photo_page_url: c.pageUrl,
            photo_updated_at: new Date().toISOString(),
          })
          .eq('id', athlete.id),
        'save photo',
      );
      if (athlete.photo_path && athlete.photo_path !== path) await db.storage.from(PHOTO_BUCKET).remove([athlete.photo_path]);
      added++;
      note(`  + ${name}: ${c.file} (${c.license}, ${c.author})`);
      await sleep(500); // be gentle with Wikimedia
    }
    note(`photos: ${added} added or updated, ${unchanged} unchanged, ${removed} removed`);
    must(
      await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: true, summary: { kind: 'photos', log } }).eq('id', run.id),
      'finish run',
    );
  } catch (error) {
    note(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: false, summary: { kind: 'photos', log } }).eq('id', run.id);
    process.exitCode = 1;
  }
}

(args.includes('--dry-run') ? dryRun() : main()).catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

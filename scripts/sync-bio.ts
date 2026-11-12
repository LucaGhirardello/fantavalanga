// Athlete card data (SPEC 5b, A2), weekly on GitHub Actions ("Athlete card data")
// or by hand with `npm run bio`. Public sources only:
//   - FIS athlete page: birth date, skis;
//   - FIS podiums pages: World Cup wins and podiums, World Championships and
//     Olympic individual medals;
//   - FIS cups page: first World Cup season, crystal globes;
//   - Wikidata (FIS competitor ID P2772): height.
// Missing data stay empty and the card does not show them. One FIS page per second.
// Options: --ids 106332,155859 (only these competitor IDs).

import { createClient } from '@supabase/supabase-js';

import { parseBiography, parseCupHistory, parsePodiums } from '@/fis/parse';
import type { Database } from '@/lib/database.types';
import { fetchBiography, fetchCupPoints, fetchPodiums } from '@/sync/fis-client';
import { must } from '@/sync/recompute';

import { wikidataHeights } from './photos-lib';

const args = process.argv.slice(2);
const only = (() => {
  const i = args.indexOf('--ids');
  return i === -1 ? null : new Set(args[i + 1].split(','));
})();
const log: string[] = [];
const note = (line: string) => {
  log.push(line);
  console.log(line);
};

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

  const run = must(await db.from('sync_runs').insert({ summary: { kind: 'bio' } }).select('id').single(), 'start run');
  try {
    const athletes = must(
      await db.from('athletes').select('id, first_name, last_name, fis_competitor_id').eq('active', true).not('fis_competitor_id', 'is', null).range(0, 1999),
      'read athletes',
    ).filter((a) => !only || only.has(a.fis_competitor_id!));
    note(`bio: ${athletes.length} athletes with a FIS competitor ID`);
    // Season in progress as a FIS code: "2026/27" → 2027.
    const season = must(await db.from('rounds').select('season').order('season', { ascending: false }).limit(1), 'read season')[0].season;
    const seasonInProgress = 2000 + Number(season.slice(-2));
    const heights = await wikidataHeights(athletes.map((a) => a.fis_competitor_id!));
    note(`bio: ${heights.size} heights on Wikidata`);

    let saved = 0;
    let failed = 0;
    for (const a of athletes) {
      const id = a.fis_competitor_id!;
      try {
        const bio = parseBiography(await fetchBiography(id));
        const wc = parsePodiums(await fetchPodiums(id, 'WC'), 'WC');
        const wsc = parsePodiums(await fetchPodiums(id, 'WSC'), 'WSC');
        const owg = parsePodiums(await fetchPodiums(id, 'OWG'), 'OWG');
        const cups = parseCupHistory(await fetchCupPoints(id), seasonInProgress);
        const podiums = wc ? wc.first + wc.second + wc.third : null;
        const best = !wc ? null : wc.first > 0 ? 1 : wc.second > 0 ? 2 : wc.third > 0 ? 3 : null;
        const medals = (p: typeof wsc) => (p && p.first + p.second + p.third > 0 ? [p.first, p.second, p.third] : null);
        must(
          await db
            .from('athletes')
            .update({
              birth_date: bio.birthDate,
              skis: bio.skis,
              height_cm: heights.get(id) ?? null,
              wc_wins: wc?.first ?? null,
              wc_podiums: podiums,
              wc_best_rank: best,
              wc_first_season: cups.firstSeason,
              crystal_globes: cups.globes,
              wsc_medals: medals(wsc),
              owg_medals: medals(owg),
              bio_updated_at: new Date().toISOString(),
            })
            .eq('id', a.id),
          'save bio',
        );
        saved++;
      } catch (error) {
        failed++;
        note(`  ! ${a.first_name} ${a.last_name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    note(`bio: ${saved} saved, ${failed} failed`);
    must(
      await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: failed === 0, summary: { kind: 'bio', log } }).eq('id', run.id),
      'finish run',
    );
  } catch (error) {
    note(`ERROR: ${error instanceof Error ? error.message : String(error)}`);
    await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: false, summary: { kind: 'bio', log } }).eq('id', run.id);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

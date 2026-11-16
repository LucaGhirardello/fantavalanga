// New price rule for athletes added from the FIS start lists (Luca, 16/11/2026):
// the best of the last three seasons instead of the average of the last two.
// Without arguments it only lists who would change (nothing is written).
// With "apply" it updates the price of those athletes: it applies to new purchases
// only, teams that already bought them keep the price they paid.
// Run from GitHub: Actions → "DB fix" → script "2026-11-16-returning-prices".

import { createClient } from '@supabase/supabase-js';

import { parseCupPoints } from '@/fis/parse';
import type { Database } from '@/lib/database.types';
import { returningPrice } from '@/scoring/price';
import { fetchCupPoints } from '@/sync/fis-client';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });
const apply = process.argv.includes('apply') || process.env.APPLY === 'true';
const SEASON = 2027; // 2026/27

async function main() {
  const added = must(
    await db.from('athletes').select('id, first_name, last_name, price, fis_competitor_id, price_note').ilike('price_note', 'Aggiunto in automatico%'),
    'read added athletes',
  );
  console.log(`${added.length} athletes added from the start lists; ${apply ? 'APPLYING' : 'dry run (nothing written)'}`);
  let changed = 0;
  for (const a of added) {
    if (!a.fis_competitor_id) continue;
    const cups = parseCupPoints(await fetchCupPoints(a.fis_competitor_id));
    const seasons = [SEASON - 1, SEASON - 2, SEASON - 3].map((s) => cups.get(s) ?? 0);
    const price = returningPrice(seasons);
    if (price === a.price) continue;
    changed++;
    console.log(`  ${a.first_name} ${a.last_name}: ${a.price} → ${price} (stagioni ${SEASON - 3}: ${seasons[2]}, ${SEASON - 2}: ${seasons[1]}, ${SEASON - 1}: ${seasons[0]})`);
    if (apply) {
      const note = `Aggiunto in automatico dalla lista di partenza FIS; prezzo ricalcolato il 16/11/2026 sulla migliore delle ultime tre stagioni (${SEASON - 3}: ${seasons[2]}, ${SEASON - 2}: ${seasons[1]}, ${SEASON - 1}: ${seasons[0]})`;
      must(await db.from('athletes').update({ price, price_note: note }).eq('id', a.id), 'update price');
    }
  }
  console.log(`${changed} prices ${apply ? 'updated' : 'would change'}`);
}

void main();

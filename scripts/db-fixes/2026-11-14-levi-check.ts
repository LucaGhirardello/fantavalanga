// Read-only check after Levi (14/11): race results as saved, O'Brien's status,
// Vlhova's athlete row. Changes nothing.
// Run from GitHub: Actions → "DB fix" → script "2026-11-14-levi-check".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

async function main() {
  const race = must(await db.from('races').select('*').eq('race_date', '2026-11-14').eq('gender', 'F').single(), 'read race');
  console.log('race', race.id, race.location, race.status, 'official', race.results_official, 'synced', race.synced_at);
  const results = must(
    await db.from('race_results').select('rank, status, bib, run1_rank, run2_rank, gap_to_winner_ms, athlete_id, athletes(first_name, last_name, nation)').eq('race_id', race.id).order('rank', { nullsFirst: false }),
    'read results',
  );
  for (const r of results.slice(0, 12)) console.log(`  ${r.rank} ${r.athletes?.last_name} (${r.athletes?.nation}) bib ${r.bib} run1 ${r.run1_rank} run2 ${r.run2_rank} gap ${r.gap_to_winner_ms} ${r.status}`);
  for (const r of results.filter((x) => /brien|aicher|vlhov/i.test(x.athletes?.last_name ?? ''))) {
    console.log(`  * ${r.athletes?.last_name}: rank ${r.rank} status ${r.status} run1 ${r.run1_rank}`);
  }
  console.log('statuses', JSON.stringify(results.reduce((m: Record<string, number>, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {})));
  const start = must(await db.from('race_start_list').select('bib, athletes(last_name)').eq('race_id', race.id).order('bib'), 'read start list');
  console.log('start list rows', start.length, start.slice(0, 5).map((s) => `${s.bib} ${s.athletes?.last_name}`).join(', '));
  const scores = must(await db.from('athlete_race_scores').select('athlete_id, total, breakdown').eq('race_id', race.id), 'read scores');
  const ob = results.find((x) => /brien/i.test(x.athletes?.last_name ?? ''));
  if (ob) console.log('  O\'Brien score', JSON.stringify(scores.find((s) => s.athlete_id === ob.athlete_id)));
  const vl = must(await db.from('athletes').select('id, first_name, last_name, active, price, fis_code, gender, price_note').ilike('last_name', 'vlhov%'), 'read Vlhova');
  console.log('Vlhova', JSON.stringify(vl));
  const added = must(await db.from('athletes').select('first_name, last_name, active, price, price_note').ilike('price_note', 'Aggiunto in automatico%'), 'read auto-added');
  console.log('auto-added athletes', added.length, added.map((a) => `${a.last_name} ${a.active ? '' : '(inactive)'}`).join(', '));
  const inactive = must(await db.from('athletes').select('last_name, gender, fis_code').eq('active', false), 'read inactive');
  console.log('inactive athletes', inactive.length, inactive.map((a) => a.last_name).join(', '));
}

void main();

// Calendar verified by Luca (sources: Snowbrains 18/10 upd. 30/10, Val di Fassa
// official site, alpineskiworldcup.com upd. 30/10):
//   - F SL Tuesday 22/12/2026: Courchevel (FRA);
//   - F DH Saturday 9/1/2027 and F SG Sunday 10/1/2027: Val di Fassa (ITA), start 11:30
//     Italian time both (10:30 UTC). In Italy, so the home-hero bonus applies.
// Updates the existing races in place (same ids). Safe to run more than once.
// Run from GitHub: Actions → "DB fix" → script "2026-11-07-calendar".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { must } from '@/sync/recompute';

try {
  process.loadEnvFile('.env');
} catch {
  // On GitHub Actions the variables come from the repository secrets.
}
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const fixes = [
  { race_date: '2026-12-22', discipline: 'SL', from: ['Méribel o Courchevel (da definire)', 'Courchevel'], set: { location: 'Courchevel', country: 'FRA' } },
  { race_date: '2027-01-09', discipline: 'DH', from: ['Da definire', 'Val di Fassa'], set: { location: 'Val di Fassa', country: 'ITA', start_time: '2027-01-09T10:30:00Z' } },
  { race_date: '2027-01-10', discipline: 'SG', from: ['Da definire', 'Val di Fassa'], set: { location: 'Val di Fassa', country: 'ITA', start_time: '2027-01-10T10:30:00Z' } },
];

async function main() {
  for (const fix of fixes) {
    const races = must(
      await db
        .from('races')
        .select('id, race_date, gender, discipline, location, country, start_time, status')
        .eq('gender', 'F')
        .eq('race_date', fix.race_date)
        .eq('discipline', fix.discipline)
        .in('location', fix.from),
      'read race',
    );
    console.log('before:', JSON.stringify(races));
    if (races.length !== 1) throw new Error(`expected 1 race on ${fix.race_date}, found ${races.length}`);
    const results = must(await db.from('race_results').select('race_id').eq('race_id', races[0].id), 'read results');
    if (results.length > 0) throw new Error(`race ${races[0].id} already has results: not touching it`);
    must(await db.from('races').update(fix.set).eq('id', races[0].id), 'update race');
    console.log(`race ${races[0].id}: ${fix.race_date} F ${fix.discipline} → ${JSON.stringify(fix.set)}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

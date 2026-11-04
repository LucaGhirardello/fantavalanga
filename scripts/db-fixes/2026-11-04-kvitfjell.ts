// Narvik gave up its women's speed races (19/10/2026): they move to Kvitfjell (29/10),
// superG on Friday 12/3/2027 and downhill on Saturday 13/3/2027 (the opposite order
// of our provisional calendar). Updates the two existing races in place, keeping
// their ids. Safe to run more than once.
// Run from GitHub: Actions → "DB fix" → script "2026-11-04-kvitfjell".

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
  { race_date: '2027-03-12', discipline: 'SG' },
  { race_date: '2027-03-13', discipline: 'DH' },
];

async function main() {
  const races = must(
    await db
      .from('races')
      .select('id, race_date, gender, location, discipline, status')
      .eq('gender', 'F')
      .in('race_date', fixes.map((f) => f.race_date))
      .in('location', ['Narvik (da confermare)', 'Kvitfjell']),
    'read races',
  );
  console.log('before:', JSON.stringify(races));
  if (races.length !== fixes.length) throw new Error(`expected ${fixes.length} races, found ${races.length}`);

  const results = must(
    await db.from('race_results').select('race_id').in('race_id', races.map((r) => r.id)),
    'read results',
  );
  if (results.length > 0) throw new Error('these races already have results: not touching them');

  for (const fix of fixes) {
    const race = races.find((r) => r.race_date === fix.race_date)!;
    must(
      await db.from('races').update({ location: 'Kvitfjell', discipline: fix.discipline }).eq('id', race.id),
      'update race',
    );
    console.log(`race ${race.id}: ${fix.race_date} F ${fix.discipline} Kvitfjell`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

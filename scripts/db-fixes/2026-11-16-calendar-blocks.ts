// Read-only: the season's races grouped in blocks of consecutive race days (a day
// without races starts a new block), to discuss the "one change per block" rule.

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

async function main() {
  const races = must(
    await db.from('races').select('race_date, location, gender, discipline, status, rounds(number)').order('race_date'),
    'read races',
  ).filter((r) => r.status !== 'cancelled');
  const day = (d: string) => Date.parse(`${d}T12:00:00Z`) / 86_400_000;
  let block = 0;
  let last: string | null = null;
  for (const r of races) {
    if (last === null || day(r.race_date) - day(last) > 1) block++;
    last = r.race_date;
    console.log(`B${block}\t${r.race_date}\tG${(r.rounds as { number: number } | null)?.number}\t${r.gender} ${r.discipline}\t${r.location}`);
  }
  console.log('races', races.length, 'blocks', block);
}

void main();

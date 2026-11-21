// Unique team names (21/11/2026, approved by Luca): the newer of the two
// "Valanga Rosa" teams (id 18, created 06/11, no leagues) becomes "Valanga Rosa 2".
// Only if it is still called "Valanga Rosa". Then lists any duplicates left.
// Run from GitHub: Actions → "DB fix" → script "2026-11-21-rename-duplicate-team".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

async function main() {
  const res = await db.from('teams').update({ name: 'Valanga Rosa 2' }).eq('id', 18).eq('name', 'Valanga Rosa').select('id, name');
  if (res.error) throw new Error(res.error.message);
  console.log('renamed', JSON.stringify(res.data));
  const teams = await db.from('teams').select('id, name, season');
  if (teams.error) throw new Error(teams.error.message);
  const seen = new Map<string, number>();
  let dup = 0;
  for (const t of teams.data) {
    const k = `${t.season}|${norm(t.name)}`;
    if (seen.has(k)) {
      dup++;
      console.log(`STILL DUPLICATE ${k}: ${seen.get(k)} and ${t.id}`);
    }
    seen.set(k, t.id);
  }
  console.log(dup ? `${dup} duplicates left` : 'no duplicates left');
  if (dup) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Read-only: teams whose names are the same once case and spaces are ignored
// (needed before the unique-name rule of 21/11/2026). Changes nothing.
// Run from GitHub: Actions → "DB fix" → script "2026-11-21-duplicate-team-names".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

async function main() {
  const teams = await db.from('teams').select('id, user_id, name, season, created_at').order('id');
  if (teams.error) throw new Error(teams.error.message);
  const roles = await db.from('profiles').select('user_id, role');
  const admin = new Set((roles.data ?? []).filter((p) => p.role === 'admin').map((p) => p.user_id));
  const groups = new Map<string, typeof teams.data>();
  for (const t of teams.data) {
    const k = `${t.season}|${norm(t.name)}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  console.log(`${teams.data.length} teams`);
  for (const [k, list] of groups) {
    if (list.length < 2) continue;
    console.log(`DUPLICATE ${k}`);
    for (const t of list) {
      const lineup = await db.from('team_members').select('athlete_id', { count: 'exact', head: true }).eq('team_id', t.id);
      const leagues = await db.from('league_members').select('league_id', { count: 'exact', head: true }).eq('team_id', t.id);
      console.log(`  team ${t.id} "${t.name}" created ${t.created_at} owner ${t.user_id.slice(0, 8)}${admin.has(t.user_id) ? ' (admin)' : ''} lineup rows ${lineup.count ?? lineup.error?.message} leagues ${leagues.count ?? leagues.error?.message}`);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

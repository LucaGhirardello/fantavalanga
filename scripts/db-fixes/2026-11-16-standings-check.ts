// Read-only: what the Standings tab shows right now (general, each played round,
// each month, World Championships). Changes nothing.
// Run from GitHub: Actions → "DB fix" → script "2026-11-16-standings-check".

import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

type Row = { rank: number; team_name: string; points: number };
const show = (label: string, res: { data: Row[] | null; error: { message: string } | null }) => {
  if (res.error) return console.log(`${label}: ERROR ${res.error.message}`);
  const rows = res.data ?? [];
  console.log(`${label}: ${rows.length} teams`);
  for (const r of rows.slice(0, 15)) console.log(`  ${r.rank}. ${r.team_name} — ${r.points} pt`);
};

async function main() {
  const rounds = await db.from('rounds').select('id, number, end_date, lock_at').order('number');
  const done = await db.from('races').select('round_id').eq('status', 'completed');
  const played = (rounds.data ?? []).filter((r) => (done.data ?? []).some((x) => x.round_id === r.id));
  console.log('played rounds', played.map((r) => `G${r.number} (${r.end_date})`).join(', '));
  show('GENERAL', (await db.rpc('season_standings')) as never);
  for (const r of played) show(`ROUND ${r.number}`, (await db.rpc('round_standings', { p_round_number: r.number })) as never);
  for (const m of [...new Set(played.map((r) => r.end_date.slice(0, 7)))]) show(`MONTH ${m}`, (await db.rpc('month_standings', { p_month: m })) as never);
  show('WORLDS', (await db.rpc('worlds_standings')) as never);
  const teams = await db.from('teams').select('id', { count: 'exact', head: true });
  console.log('teams in the database', teams.count);
}

void main();

// Read-only: what the FIS page of the Levi women's slalom (14/11) says now, raw,
// next to what our parser makes of it. Changes nothing.

import { createClient } from '@supabase/supabase-js';

import { parseRaceTable } from '@/fis/parse';
import type { Database } from '@/lib/database.types';
import { fetchRace } from '@/sync/fis-client';
import { must } from '@/sync/recompute';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

async function main() {
  const race = must(await db.from('races').select('id, fis_race_id').eq('race_date', '2026-11-14').eq('gender', 'F').single(), 'read race');
  console.log('FIS race', race.fis_race_id);
  const html = await fetchRace(race.fis_race_id!);
  const rows = [...html.matchAll(/<a class="table-row"[^>]*competitorid=(\d+)[^>]*>([\s\S]*?)<\/a>/g)].slice(0, 6);
  for (const m of rows) {
    const text = m[2].replace(/<!--[\s\S]*?-->/g, '').split(/<[^>]+>/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    console.log('RAW', text.join(' | '));
  }
  const head = html.match(/<div class="table-row[^"]*heading[\s\S]{0,1500}/)?.[0] ?? '';
  console.log('HEADER', head.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 400));
  for (const e of parseRaceTable(html).slice(0, 6)) console.log('PARSED', e.rank, e.bib, e.lastName, e.run1Ms, e.run2Ms, e.totalMs, e.status);
}

void main();

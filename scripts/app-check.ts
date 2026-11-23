// Read-only check of what the app reads, with the public (publishable) key, as a
// visitor would: prints OK or the exact error for each query. Changes nothing.
// Run from GitHub: Actions → "App check" → Run workflow.

import { createClient } from '@supabase/supabase-js';

import { calendarUrl } from '@/calendar/file';
import type { Database } from '@/lib/database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

let failures = 0;
async function check(name: string, run: () => PromiseLike<{ data: unknown; error: { message: string; details?: string; hint?: string; code?: string } | null }>) {
  const { data, error } = await run();
  if (error) {
    failures++;
    console.log(`ERROR ${name}: ${error.code ?? ''} ${error.message} ${error.details ?? ''} ${error.hint ?? ''}`);
  } else {
    console.log(`OK    ${name}: ${Array.isArray(data) ? `${data.length} rows` : JSON.stringify(data)?.slice(0, 80)}`);
  }
  return data;
}

async function main() {
  // The app reads the season from the public rounds table (current_season() is server-only).
  const latest = (await check('current season', () =>
    db.from('rounds').select('season').order('season', { ascending: false }).limit(1),
  )) as { season: string }[] | null;
  const season = latest?.[0]?.season ?? '';
  const rounds = ((await check('calendar rounds', () =>
    db.from('rounds').select('id, number, start_date, end_date, lock_at').eq('season', season).order('number'),
  )) ?? []) as { id: number }[];
  const upcoming = (await check('next lock times', () =>
    db.from('rounds').select('number, lock_at').eq('season', season).gt('lock_at', new Date().toISOString()).order('number').limit(3),
  )) as { number: number; lock_at: string }[] | null;
  for (const r of upcoming ?? []) {
    const { data: first } = await db
      .from('races')
      .select('race_date, start_time, location, rounds!inner(number, season)')
      .eq('rounds.number', r.number)
      .eq('rounds.season', season)
      .neq('status', 'cancelled')
      .order('race_date')
      .order('start_time', { nullsFirst: false })
      .limit(1);
    const race = first?.[0];
    const start = race?.start_time
      ? new Date(race.start_time).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })
      : `${race?.race_date} (orario non ancora noto: 10:00)`;
    console.log(
      `      round ${r.number} locks ${new Date(r.lock_at).toLocaleString('it-IT', { timeZone: 'Europe/Rome' })}; first race ${race?.location} ${start}`,
    );
  }
  await check('calendar races', () =>
    db
      .from('races')
      .select('id, round_id, race_date, start_time, location, discipline, gender, status, results_official, is_world_champs, is_finals')
      .in('round_id', rounds.map((r) => r.id))
      .order('race_date')
      .order('start_time', { nullsFirst: false }),
  );
  await check('calendar races (no second order)', () =>
    db.from('races').select('id, round_id, race_date, start_time').in('round_id', rounds.map((r) => r.id)).order('race_date'),
  );
  await check('race detail', () =>
    db.from('races').select('id, race_date, location, rounds(number)').eq('status', 'completed').limit(1),
  );
  await check('race results', () => db.from('race_results').select('athlete_id, rank, athletes(first_name)').limit(5));
  await check('athlete scores', () => db.from('athlete_race_scores').select('race_id, athlete_id, total').limit(5));
  await check('season_standings', () => db.rpc('season_standings'));
  await check('round_standings', () => db.rpc('round_standings'));
  // Standings of each race (Standings tab, "Gara", since 16/11): the completed races and the last one's ranking.
  const done = ((await check('completed races', () =>
    db.from('races').select('id, race_date, location, sfondo').eq('status', 'completed').in('round_id', rounds.map((r) => r.id)).order('race_date'),
  )) ?? []) as { id: number; race_date: string; location: string; sfondo: string | null }[];
  for (const r of done) console.log(`      ${r.race_date} ${r.location} (scene ${r.sfondo})`);
  if (done.length) await check('race_standings (last race)', () => db.rpc('race_standings', { p_race_id: done[done.length - 1].id }));
  await check('month_standings', () => db.rpc('month_standings'));
  await check('worlds_standings', () => db.rpc('worlds_standings'));
  await check('super_league_standings', () => db.rpc('super_league_standings'));
  await check('wc_standings', () => db.from('wc_standings').select('rank').limit(1));
  await check('jury bonus types', () => db.from('jury_bonus_types').select('code, label').eq('active', true));
  await check('athletes', () => db.from('athletes').select('id, last_name, price').eq('active', true).limit(5));
  // Photos are paused (decided by Luca, 06/11/2026): no photo should be shown.
  const photos = await db.from('athletes').select('id').not('photo_path', 'is', null).limit(1000);
  if (photos.error?.code === '42703') console.log('OK    photos: columns not in the database (paused), every athlete shows the flag');
  else if (photos.error) {
    failures++;
    console.log(`ERROR photos: ${photos.error.message}`);
  } else console.log(`${photos.data.length === 0 ? 'OK   ' : 'WARN '} photos: ${photos.data.length} athletes with a photo`);
  // Race day (B7, C1): run times and start lists of the next races.
  const next = (await check('next races (run times)', () =>
    db
      .from('races')
      .select('id, race_date, location, discipline, gender, start_time, run2_time, watch_channel')
      .gte('race_date', new Date().toISOString().slice(0, 10))
      .neq('status', 'cancelled')
      .order('race_date')
      .limit(4),
  )) as { id: number; race_date: string; location: string; discipline: string; gender: string; start_time: string | null; run2_time: string | null }[] | null;
  const rome = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) : '–');
  for (const r of next ?? []) {
    const { count } = await db.from('race_start_list').select('athlete_id', { count: 'exact', head: true }).eq('race_id', r.id);
    console.log(`      ${r.race_date} ${r.location} ${r.discipline} ${r.gender}: run 1 ${rome(r.start_time)}, run 2 ${rome(r.run2_time)}, start list ${count ?? 0}`);
  }
  // Calendar file (F5), as a phone would fetch it.
  const ics = await fetch(calendarUrl(url));
  const body = ics.ok ? await ics.text() : '';
  if (ics.ok && body.startsWith('BEGIN:VCALENDAR')) {
    console.log(`OK    calendar file: ${(body.match(/BEGIN:VEVENT/g) ?? []).length} events, ${ics.headers.get('content-type')}`);
  } else {
    failures++;
    console.log(`ERROR calendar file: HTTP ${ics.status}`);
  }
  console.log(failures === 0 ? 'ALL APP READS OK' : `${failures} FAILED`);
  if (failures > 0) process.exitCode = 1;
}

void main();

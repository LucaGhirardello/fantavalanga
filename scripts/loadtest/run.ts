// Load test (L5, lancio di dicembre): the four launch scenarios against the TEST Supabase
// project, never the real one (the workflow checks it, and this script checks again).
// Measures time (p50, p95, max), errors and bytes of every kind of request, and the
// points recompute with thousands of teams. Writes a report in Markdown.
//
// Env: LOADTEST_SUPABASE_URL, LOADTEST_PUBLISHABLE_KEY, LOADTEST_SECRET_KEY,
//      LOADTEST_PASSWORD (of the fake users), REAL_SUPABASE_URL (only to refuse it),
//      LOADTEST_SPEED (1 = real durations; 2 = twice as fast…), LOADTEST_REPORT (file).
import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'node:fs';

import type { Database } from '@/lib/database.types';
import { recomputeSeasonScores } from '@/sync/recompute';

const URL_ = process.env.LOADTEST_SUPABASE_URL ?? '';
const ANON = process.env.LOADTEST_PUBLISHABLE_KEY ?? '';
const SECRET = process.env.LOADTEST_SECRET_KEY ?? '';
const PASSWORD = process.env.LOADTEST_PASSWORD ?? '';
const SPEED = Number(process.env.LOADTEST_SPEED ?? '1') || 1;
const REPORT = process.env.LOADTEST_REPORT ?? 'loadtest-report.md';
if (!URL_ || !ANON || !SECRET || !PASSWORD) throw new Error('Missing LOADTEST_* settings');
if (process.env.REAL_SUPABASE_URL && URL_.replace(/\/$/, '') === process.env.REAL_SUPABASE_URL.replace(/\/$/, '')) {
  throw new Error('LOADTEST_SUPABASE_URL is the REAL project: refused.');
}

// ---------- measuring ----------

interface Sample {
  ms: number;
  ok: boolean;
  bytes: number;
}
const samples = new Map<string, Sample[]>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function call(name: string, path: string, init: RequestInit & { token?: string } = {}): Promise<unknown> {
  const headers: Record<string, string> = { apikey: ANON, 'content-type': 'application/json', ...(init.headers as Record<string, string>) };
  if (init.token) headers.authorization = `Bearer ${init.token}`;
  const start = performance.now();
  let ok = false;
  let bytes = 0;
  let body: unknown = null;
  try {
    const res = await fetch(`${URL_}${path}`, { ...init, headers });
    const text = await res.text();
    bytes = Buffer.byteLength(text);
    ok = res.ok;
    body = text ? JSON.parse(text) : null;
    if (!ok && process.env.LOADTEST_VERBOSE) console.log(name, res.status, text.slice(0, 200));
  } catch (e) {
    if (process.env.LOADTEST_VERBOSE) console.log(name, e);
  }
  const list = samples.get(name) ?? [];
  list.push({ ms: performance.now() - start, ok, bytes });
  samples.set(name, list);
  return body;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

const rpc = (name: string, fn: string, args: object, token?: string, query = '') =>
  call(name, `/rest/v1/rpc/${fn}${query}`, { method: 'POST', body: JSON.stringify(args), token });

/** Starts `count` tasks spread evenly over `seconds` (divided by the speed), and waits for all. */
async function spread(count: number, seconds: number, task: (i: number) => Promise<void>) {
  const gap = (seconds * 1000) / SPEED / count;
  const running: Promise<void>[] = [];
  for (let i = 0; i < count; i++) {
    running.push(task(i).catch(() => {}));
    await sleep(gap);
  }
  await Promise.all(running);
}

async function eachLimited<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await work(items[next++]).catch(() => {});
    }),
  );
}

// ---------- helpers ----------

async function signIn(email: string): Promise<string | null> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${URL_}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: ANON, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    if (res.ok) return ((await res.json()) as { access_token: string }).access_token;
    if (res.status === 429) await sleep(3000 * (attempt + 1));
    else return null;
  }
  return null;
}

async function signInMany(from: number, count: number): Promise<string[]> {
  const tokens: string[] = [];
  await eachLimited([...Array(count).keys()], 10, async (i) => {
    const t = await signIn(`carico${from + i}@example.com`);
    if (t) tokens.push(t);
  });
  return tokens;
}

const admin = createClient<Database>(URL_, SECRET, { auth: { persistSession: false } });

async function cheapLineup(): Promise<{ women: number[]; men: number[] }> {
  const { data } = await admin.from('athletes').select('id, gender, price').eq('active', true).lte('price', 16);
  const all = data ?? [];
  const pick = (g: string) => all.filter((a) => a.gender === g).sort(() => Math.random() - 0.5).slice(0, 3).map((a) => a.id);
  return { women: pick('F'), men: pick('M') };
}

// What the app reads when it opens (Team tab), to measure the traffic of one visit.
async function openApp(token: string) {
  const state = (await rpc('open: my_team_state', 'my_team_state', {}, token)) as { team?: { id: number } } | null;
  await call('open: athletes', '/rest/v1/athletes?select=id,first_name,last_name,gender,nation,disciplines,price,popularity&active=eq.true&order=popularity.desc', { token });
  await call('open: rounds', '/rest/v1/rounds?select=id,number,start_date,end_date,lock_at,season&order=number', { token });
  return state?.team?.id ?? null;
}

async function openStandings(token: string, teamId: number | null) {
  await rpc('standings: top 100', 'season_standings', {}, token, '?order=rank,team_id&limit=100');
  if (teamId) await rpc('standings: my row', 'season_standings', {}, token, `?team_id=eq.${teamId}`);
  const leagues = (await rpc('leagues: my_leagues', 'my_leagues', {}, token)) as { id: number }[] | null;
  if (Array.isArray(leagues) && leagues[0]) await rpc('leagues: league_standings', 'league_standings', { p_league_id: leagues[0].id }, token, '?order=rank&limit=500');
}

// ---------- scenarios ----------

async function launchDay(lineup: { women: number[]; men: number[] }) {
  // 500 sign-ups with team and lineup in 10 minutes (users created by the admin API:
  // no email is sent; the email service is measured apart, it is Brevo's limit).
  const base = 100_000 + Math.floor(Math.random() * 100_000);
  await spread(500, 600, async (i) => {
    const email = `carico${base + i}@example.com`;
    await call('launch: sign-up (admin)', '/auth/v1/admin/users', {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}`, apikey: SECRET },
      body: JSON.stringify({ email, password: PASSWORD, email_confirm: true }),
    });
    const token = await signIn(email);
    if (!token) return;
    await openApp(token);
    await rpc('launch: create_team', 'create_team', { p_name: `Lancio ${base + i}` }, token);
    const ids = [...lineup.women, ...lineup.men];
    await rpc('launch: save_lineup', 'save_lineup', { p_athlete_ids: ids, p_captain_id: ids[0], p_vice_id: null }, token);
  });
}

async function lockRush(tokens: string[]) {
  // 300 lineup saves in the last 5 minutes before the lock (captain changed).
  await spread(Math.min(300, tokens.length), 300, async (i) => {
    const token = tokens[i];
    const state = (await rpc('lock: my_team_state', 'my_team_state', {}, token)) as { lineup?: { athlete_id: number }[] } | null;
    const ids = (state?.lineup ?? []).map((l) => l.athlete_id);
    if (ids.length !== 6) return;
    await rpc('lock: save_lineup', 'save_lineup', { p_athlete_ids: ids, p_captain_id: ids[1 + (i % 5)], p_vice_id: null }, token);
  });
}

async function afterRace(tokens: string[]) {
  // 1000 openings of standings and leagues in the same minute.
  await spread(Math.min(1000, tokens.length), 60, async (i) => {
    const token = tokens[i];
    const state = (await rpc('after: my_team_state', 'my_team_state', {}, token)) as { team?: { id: number } } | null;
    await openStandings(token, state?.team?.id ?? null);
  });
}

// ---------- main ----------

async function main() {
  const lines: string[] = [];
  const t0 = Date.now();
  const season = (await admin.from('rounds').select('season').order('season', { ascending: false }).limit(1)).data?.[0]?.season;
  if (!season) throw new Error('no rounds: run the "prepare" step first');

  // D. Points recompute with all the teams (whole season, then only the recent rounds).
  let start = performance.now();
  const full = await recomputeSeasonScores(admin, season);
  const fullSec = (performance.now() - start) / 1000;
  start = performance.now();
  const recent = await recomputeSeasonScores(admin, season, { recentDays: 30 });
  const recentSec = (performance.now() - start) / 1000;

  console.log('signing in the users of the scenarios…');
  const tokens = await signInMany(1, 1000);
  console.log(`${tokens.length} users signed in`);
  const lineup = await cheapLineup();

  console.log('scenario: launch day'); await launchDay(lineup);
  console.log('scenario: lock rush'); await lockRush(tokens.slice(0, 300));
  console.log('scenario: after the race'); await afterRace(tokens);

  // One visit's traffic: opening the app + standings + leagues.
  const visit = ['open: my_team_state', 'open: athletes', 'open: rounds', 'standings: top 100', 'standings: my row', 'leagues: my_leagues', 'leagues: league_standings'];
  const avgBytes = (name: string) => {
    const s = samples.get(name) ?? [];
    return s.length ? s.reduce((a, x) => a + x.bytes, 0) / s.length : 0;
  };
  const visitKb = visit.reduce((a, n) => a + avgBytes(n), 0) / 1024;

  lines.push(`# Test di carico – ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  lines.push('');
  lines.push(`Velocità: ×${SPEED}. Utenti collegati per gli scenari: ${tokens.length}. Durata: ${Math.round((Date.now() - t0) / 1000)} s.`);
  lines.push('');
  lines.push('## Ricalcolo dei punti');
  lines.push(`- Tutta la stagione: ${fullSec.toFixed(1)} s (${full.athleteScores} punteggi atleta e ${full.teamRounds} punteggi squadra scritti)`);
  lines.push(`- Solo giornate recenti (30 giorni): ${recentSec.toFixed(1)} s (${recent.teamRounds} punteggi squadra scritti)`);
  lines.push('');
  lines.push('## Richieste');
  lines.push('| Richiesta | Numero | Errori | p50 ms | p95 ms | max ms | KB medi |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const [name, list] of [...samples].sort()) {
    const ms = list.map((s) => s.ms);
    const errors = list.filter((s) => !s.ok).length;
    lines.push(
      `| ${name} | ${list.length} | ${errors} | ${percentile(ms, 50).toFixed(0)} | ${percentile(ms, 95).toFixed(0)} | ${Math.max(...ms).toFixed(0)} | ${(avgBytes(name) / 1024).toFixed(1)} |`,
    );
  }
  lines.push('');
  lines.push('## Traffico');
  lines.push(`- Una visita (apri l'app, classifica, leghe): circa **${visitKb.toFixed(0)} KB**.`);
  lines.push(`- Con 5 GB al mese: circa **${Math.floor((5 * 1024 * 1024) / visitKb).toLocaleString('it-IT')} visite al mese** (senza contare foto e file dell'app, che non passano da Supabase).`);
  const report = lines.join('\n');
  writeFileSync(REPORT, report);
  console.log(report);
}

if (process.argv[1]?.endsWith('run.ts')) void main().catch((e) => {
  console.error(e);
  process.exit(1);
});

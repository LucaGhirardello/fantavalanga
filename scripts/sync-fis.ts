// Automatic import from FIS (phase 6). Runs every hour on GitHub Actions, or by
// hand with `npm run sync` (add `-- --full` to re-read the whole calendar).
//   1. calendar: exact start times, cancellations, official results, lock times;
//   2. start lists and results of races around today: links athletes to FIS,
//      adds new athletes (priced on the last two seasons), saves results;
//   3. recomputes athlete and team points for the whole season.
// With `--live` (every 5 minutes while races are on, SPEC 5b C2) it only reads
// today's start lists and results and recomputes the points.
// Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (from .env or the environment).

import { createClient } from '@supabase/supabase-js';

import { CALENDAR_BUCKET, CALENDAR_FILE } from '@/calendar/file';
import { buildIcs } from '@/calendar/ics';

import { hasResults, parseCalendar, parseCupPoints, parseCupStandings, parseEvent, parseRaceTable, type FisEntry, type FisRace } from '@/fis/parse';
import type { Database } from '@/lib/database.types';
import { returningPrice } from '@/scoring/price';
import { fetchCalendar, fetchCupPoints, fetchCupStandings, fetchEvent, fetchRace, FisUnavailableError } from '@/sync/fis-client';
import { matchAthlete, titleCase } from '@/sync/match';
import { toResultRows } from '@/sync/results';
import { roundLockAt } from '@/sync/lock';
import { must, readAll, recomputeSeasonScores } from '@/sync/recompute';
import { compareCupStandings, ourCupPoints, toStandingRows } from '@/sync/wc-standings';

import { sendPushes } from './push';

try {
  process.loadEnvFile('.env');
} catch {
  // On GitHub Actions the variables come from the repository secrets.
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const RACE_WINDOW_DAYS = 3;
const DAY = 86_400_000;

type Athlete = Database['public']['Tables']['athletes']['Row'];
type DbRace = Database['public']['Tables']['races']['Row'];
type Round = Database['public']['Tables']['rounds']['Row'];
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
type RaceUpdate = Database['public']['Tables']['races']['Update'];
type AthleteUpdate = Database['public']['Tables']['athletes']['Update'];

const log: string[] = [];
const note = (line: string) => {
  log.push(line);
  console.log(line);
};

/** Calendar date of an ISO time in Italian time, e.g. "2026-10-24". */
const romeDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

// --- 1. Calendar --------------------------------------------------------------

async function syncCalendar(seasonCode: number, full: boolean, races: DbRace[], rounds: Round[]) {
  const now = Date.now();
  const near = (r: DbRace) => Math.abs(Date.parse(`${r.race_date}T12:00:00Z`) - now) <= RACE_WINDOW_DAYS * DAY;

  let eventIds: string[];
  if (full) {
    eventIds = [];
    for (const category of ['WC', 'WSC'] as const) eventIds.push(...parseCalendar(await fetchCalendar(seasonCode, category)));
  } else {
    eventIds = [...new Set(races.filter((r) => near(r) && r.fis_event_id).map((r) => r.fis_event_id!))];
  }
  note(`calendar: ${eventIds.length} events to read (${full ? 'full' : 'races around today'})`);

  for (const eventId of eventIds) {
    const fisRaces = parseEvent(await fetchEvent(eventId, seasonCode)).filter(
      (r) => r.category === 'WC' || r.category === 'WSC',
    );
    for (const fisRace of fisRaces) await applyFisRace(eventId, fisRace, races, rounds);
  }
}

async function applyFisRace(eventId: string, fisRace: FisRace, races: DbRace[], rounds: Round[]) {
  const date = fisRace.start ? romeDate(fisRace.start) : fisRace.date;
  let race = races.find((r) => r.fis_race_id === fisRace.raceId);
  race ??= races.find(
    (r) =>
      r.fis_race_id === null &&
      r.race_date === date &&
      r.gender === fisRace.gender &&
      r.discipline === fisRace.discipline &&
      r.is_world_champs === (fisRace.category === 'WSC'),
  );
  if (!race) {
    note(`  ! FIS race ${fisRace.raceId} (${fisRace.gender} ${fisRace.discipline} ${date}) not in our calendar`);
    return;
  }

  const update: RaceUpdate = {
    fis_race_id: fisRace.raceId,
    fis_event_id: eventId,
    results_official: fisRace.official,
  };
  if (fisRace.start) update.start_time = new Date(fisRace.start).toISOString();
  // Second run (SL, GS). The column arrives with the race-day migration: skipped until then.
  if (fisRace.run2Start && 'run2_time' in race) update.run2_time = new Date(fisRace.run2Start).toISOString();
  if (fisRace.cancelled) update.status = 'cancelled';
  if (date && date !== race.race_date) {
    // Rescheduled race: it counts in the block of race days it is actually run in
    // (SPEC 3.9; rounds are blocks of consecutive race days since 16/11): the round
    // whose days contain it or touch it, otherwise the next round not locked yet.
    const open = (r: Round) => !r.lock_at || Date.parse(r.lock_at) > Date.now();
    const season = rounds.filter((r) => r.season === rounds[0].season).sort((a, b) => a.number - b.number);
    const near = (r: Round) => addDays(r.start_date, -1) <= date && date <= addDays(r.end_date, 1);
    const round =
      season.find((r) => r.start_date <= date && date <= r.end_date) ??
      season.find((r) => near(r) && open(r)) ??
      season.find((r) => r.start_date > date && open(r));
    if (round) {
      update.race_date = date;
      update.round_id = round.id;
      note(`  race ${race.id} moved to ${date} (round ${round.number})`);
    } else {
      note(`  ! race ${race.id} moved to ${date}, but no open round can take it: fix the rounds by hand`);
    }
  }
  const changed = Object.entries(update).some(([k, v]) => race[k as keyof DbRace] !== v);
  if (changed) {
    must(await db.from('races').update(update).eq('id', race.id), 'update race');
    Object.assign(race, update);
  }
}

/**
 * Lock 1 hour before the first race of each future round (estimated start
 * 10:00 Italian time until FIS publishes it). A round already locked never moves.
 */
async function syncLockTimes(races: DbRace[], rounds: Round[]) {
  const now = Date.now();
  for (const round of rounds) {
    if (round.lock_at && Date.parse(round.lock_at) <= now) continue;
    const lockAt = roundLockAt(races.filter((r) => r.round_id === round.id));
    if (!lockAt || (round.lock_at && Date.parse(round.lock_at) === Date.parse(lockAt))) continue;
    must(await db.from('rounds').update({ lock_at: lockAt }).eq('id', round.id), 'update lock time');
    note(`  round ${round.number}: lock at ${lockAt}`);
    round.lock_at = lockAt;
  }
}

// --- 2. Start lists and results ------------------------------------------------

async function resolveAthlete(entry: FisEntry, race: DbRace, seasonCode: number, athletes: Athlete[]): Promise<Athlete> {
  const found = matchAthlete(entry, athletes);
  if (found) {
    const update: AthleteUpdate = {};
    if (!found.fis_code) update.fis_code = entry.fisCode;
    if (!found.fis_competitor_id) update.fis_competitor_id = entry.competitorId;
    if (!found.disciplines.includes(race.discipline)) update.disciplines = [...found.disciplines, race.discipline];
    if (!found.active) update.active = true; // back from retirement
    if (Object.keys(update).length > 0) {
      must(await db.from('athletes').update(update).eq('id', found.id), 'update athlete');
      Object.assign(found, update);
    }
    return found;
  }

  // New athlete (debut, wild card, comeback): priced on the average of the last
  // two seasons, minimum 5 (SPEC 3.2, "Listino automatico").
  const cups = parseCupPoints(await fetchCupPoints(entry.competitorId));
  const prev = cups.get(seasonCode - 1) ?? 0;
  const older = cups.get(seasonCode - 2) ?? 0;
  const oldest = cups.get(seasonCode - 3) ?? 0;
  const athlete = must(
    await db
      .from('athletes')
      .insert({
        first_name: entry.firstName,
        last_name: titleCase(entry.lastName),
        gender: race.gender,
        nation: entry.nation,
        disciplines: [race.discipline],
        // Best of the last three seasons (Luca, 16/11/2026).
        price: returningPrice([prev, older, oldest]),
        prev_season_points: prev,
        price_note: `Aggiunto in automatico dalla lista di partenza FIS (migliore delle ultime tre stagioni: ${seasonCode - 3}: ${oldest}, ${seasonCode - 2}: ${older}, ${seasonCode - 1}: ${prev})`,
        fis_code: entry.fisCode,
        fis_competitor_id: entry.competitorId,
        had_wc_points_before: [...cups].some(([season, points]) => season < seasonCode && points > 0),
      })
      .select()
      .single(),
    'insert athlete',
  );
  athletes.push(athlete);
  note(`  + new athlete ${athlete.first_name} ${athlete.last_name} (${athlete.nation}), ${athlete.price} credits`);
  return athlete;
}

/** X1: is this the start list of the second run (between the runs of a GS or SL)? */
async function isSecondRunList(race: DbRace, entries: FisEntry[], count: number, now: number): Promise<boolean> {
  if (race.discipline !== 'GS' && race.discipline !== 'SL') return false;
  if (!race.start_time || Date.parse(race.start_time) > now || hasResults(entries)) return false;
  if (count === 0 || count > 30) return false;
  const before = await db.from('race_start_list').select('athlete_id', { count: 'exact', head: true }).eq('race_id', race.id);
  return !before.error && (before.count ?? 0) > count;
}

async function syncRaces(seasonCode: number, races: DbRace[], athletes: Athlete[], live: boolean) {
  const now = Date.now();
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });
  const due = races.filter(
    (r) =>
      r.fis_race_id &&
      r.status !== 'cancelled' &&
      (live ? r.race_date === today : Math.abs(Date.parse(`${r.race_date}T12:00:00Z`) - now) <= RACE_WINDOW_DAYS * DAY),
  );
  note(`races: ${due.length} start lists/results to read`);

  // One race FIS cannot give (or that fails to save) never stops the others nor the
  // points: it is logged and returned, and read again at the next import.
  const failed: { raceId: number; error: unknown }[] = [];
  for (const race of due) {
    try {
      await syncRace(race, seasonCode, athletes, now);
    } catch (error) {
      note(`  ! race ${race.id}: ${error instanceof Error ? error.message : String(error)}`);
      failed.push({ raceId: race.id, error });
    }
  }
  return failed;
}

/** Start list and results of one race. */
async function syncRace(race: DbRace, seasonCode: number, athletes: Athlete[], now: number) {
  const entries = parseRaceTable(await fetchRace(race.fis_race_id!));
  if (entries.length === 0) return;
  const ids = new Map<string, number>();
  for (const entry of entries) ids.set(entry.competitorId, (await resolveAthlete(entry, race, seasonCode, athletes)).id);

  // Bib numbers for the Races tab and the "Oggi" card (SPEC 5b, B7 and C1). Kept
  // after the race too. Never stops the import (e.g. before the migration is applied).
  const startList: { race_id: number; athlete_id: number; bib: number; run2_order?: number }[] = entries
    .filter((e) => e.bib !== null && e.bib > 0)
    .map((e) => ({ race_id: race.id, athlete_id: ids.get(e.competitorId)!, bib: e.bib! }));
  // X1 (27/11): between the runs FIS shows the second-run start order (the best 30 of the
  // first run, 30th first). Saved for the provisional league standings; never for the
  // first-run start list (longer than 30, or as long as the list saved before the race).
  if (await isSecondRunList(race, entries, startList.length, now)) {
    startList.forEach((row, i) => (row.run2_order = i + 1));
    note(`  race ${race.id}: second-run start order saved (${startList.length} athletes)`);
  }
  if (startList.length > 0) {
    const saved = await db.from('race_start_list').upsert(startList, { onConflict: 'race_id,athlete_id' });
    if (saved.error) note(`  ! race ${race.id}: start list not saved (${saved.error.message})`);
    // Between the runs FIS shows only the 30 of the second run: once the race has
    // started, athletes are never taken off the list (14/11, Levi).
    else if (!race.start_time || Date.parse(race.start_time) > now) {
      const gone = await db
        .from('race_start_list')
        .delete()
        .eq('race_id', race.id)
        .not('athlete_id', 'in', `(${startList.map((r) => r.athlete_id).join(',')})`);
      if (gone.error) note(`  ! race ${race.id}: old start list rows not removed (${gone.error.message})`);
    }
  }

  if (!hasResults(entries)) {
    note(`  race ${race.id}: start list with ${entries.length} athletes`);
    return;
  }
  const twoRuns = race.discipline === 'SL' || race.discipline === 'GS';
  const rows = toResultRows(entries, twoRuns).map((r) => ({
    race_id: race.id,
    athlete_id: ids.get(r.competitorId)!,
    bib: r.bib,
    rank: r.rank,
    status: r.status,
    run1_rank: r.run1_rank,
    run2_rank: r.run2_rank,
    gap_to_winner_ms: r.gap_to_winner_ms,
  }));
  // injury_dnf and career_first_points are not in the FIS data: existing values are kept.
  must(await db.from('race_results').upsert(rows, { onConflict: 'race_id,athlete_id' }), 'save results');
  const stale = (must(await db.from('race_results').select('athlete_id').eq('race_id', race.id), 'read results') as {
    athlete_id: number;
  }[])
    .map((r) => r.athlete_id)
    .filter((id) => !rows.some((r) => r.athlete_id === id));
  if (stale.length > 0) {
    must(await db.from('race_results').delete().eq('race_id', race.id).in('athlete_id', stale), 'remove stale results');
  }
  must(
    await db.from('races').update({ status: 'completed', synced_at: new Date().toISOString() }).eq('id', race.id),
    'complete race',
  );
  race.status = 'completed';
  note(`  race ${race.id}: ${rows.length} results${race.results_official ? ' (official)' : ' (provisional)'}`);
}

// --- 3. Points -----------------------------------------------------------------

// The frequent imports recompute the team points of the recent rounds only (races in the
// last 3 days); the 4 o'clock import and "--full" recompute the whole season. Only the
// rows that changed are written (built for thousands of teams, L5).
async function syncScores(season: string, wholeSeason: boolean) {
  const r = await recomputeSeasonScores(db, season, wholeSeason ? {} : { recentDays: 3 });
  note(
    `points (${wholeSeason ? 'whole season' : `recent rounds: ${r.rounds}`}): ${r.athleteScores} athlete scores written, ${r.removedScores} removed, ${r.teamRounds} team rounds written, ` +
      (r.standings === null ? 'general standings computed at every opening (migration not applied)' : `general standings saved (${r.standings} teams)`),
  );
}

// --- 3b. Official World Cup standings (Luca, 23/11) ----------------------------

// Copied from FIS as they are (two pages, women and men), and checked against the points
// our own results give: a difference means a race we missed or read wrong, and is
// written in the log. Never stops the import.
async function syncCupStandings(season: string, seasonCode: number, races: DbRace[]) {
  const athletes = must(await db.from('athletes').select('id, fis_competitor_id').not('fis_competitor_id', 'is', null), 'read athletes');
  const byCompetitor = new Map(athletes.map((a) => [a.fis_competitor_id!, a.id]));
  const athleteOf = (competitorId: string) => byCompetitor.get(competitorId) ?? null;
  const counted = races.filter((r) => r.status === 'completed' && !r.is_world_champs);
  const results = await readAll(
    (from, to) =>
      db
        .from('race_results')
        .select('race_id, athlete_id, rank, status')
        .in('race_id', counted.map((r) => r.id))
        .order('race_id')
        .order('athlete_id')
        .range(from, to),
    'read results',
  );
  for (const gender of ['F', 'M'] as const) {
    const fis = parseCupStandings(await fetchCupStandings(seasonCode, gender));
    if (fis.length === 0) {
      note(`world cup standings ${gender}: none on FIS yet`);
      continue;
    }
    const startedAt = new Date().toISOString();
    const rows = toStandingRows(fis, season, gender, athleteOf).map((r) => ({ ...r, updated_at: startedAt }));
    must(await db.from('wc_standings').upsert(rows), 'save world cup standings');
    must(
      await db.from('wc_standings').delete().eq('season', season).eq('gender', gender).lt('updated_at', startedAt),
      'remove old world cup standings',
    );
    const provisional = counted.some((r) => r.gender === gender && !r.results_official);
    const differences = compareCupStandings(fis, ourCupPoints(counted, results, gender), athleteOf);
    note(
      `world cup standings ${gender}: ${fis.length} athletes from FIS; ` +
        (differences.length === 0
          ? 'aligned with our results'
          : `${differences.length} differences with our results${provisional ? ' (some results still provisional)' : ''}`),
    );
    for (const line of differences.slice(0, 10)) note(`  ! ${line}`);
  }
}

// --- 4. Calendar file (SPEC 5b, F5) ---------------------------------------------

/** Rewrites the .ics file phones subscribe to. Never stops the import. */
async function syncCalendarFile(roundIds: number[]) {
  const races = await db.from('races').select('*').in('round_id', roundIds);
  const rounds = await db.from('rounds').select('id, number, lock_at').in('id', roundIds);
  if (races.error || rounds.error) {
    note(`  ! calendar file not written (${(races.error ?? rounds.error)!.message})`);
    return;
  }
  const ics = buildIcs(races.data, rounds.data);
  const saved = await db.storage
    .from(CALENDAR_BUCKET)
    .upload(CALENDAR_FILE, new Blob([ics], { type: 'text/calendar' }), { upsert: true, contentType: 'text/calendar; charset=utf-8', cacheControl: '600' });
  note(saved.error ? `  ! calendar file not written (${saved.error.message})` : `calendar file: ${races.data.length} races`);
}

// --- Main ----------------------------------------------------------------------

async function main() {
  const run = must(await db.from('sync_runs').insert({}).select('id').single(), 'start run');
  try {
    const rounds = must(await db.from('rounds').select('*').order('number'), 'read rounds');
    const season = rounds.reduce((s, r) => (r.season > s ? r.season : s), rounds[0].season);
    const seasonRounds = rounds.filter((r) => r.season === season);
    const seasonCode = 2000 + Number(season.split('/')[1]); // "2026/27" → 2027
    const races = must(
      await db.from('races').select('*').in('round_id', seasonRounds.map((r) => r.id)),
      'read races',
    );
    const athletes = must(await db.from('athletes').select('*'), 'read athletes');

    // Re-read the whole calendar once a day, or when nearby races are not linked to FIS yet.
    const soon = (r: DbRace) => Date.parse(`${r.race_date}T12:00:00Z`) - Date.now() < 21 * DAY;
    const full =
      process.argv.includes('--full') ||
      new Date().getUTCHours() === 4 ||
      races.some((r) => r.fis_race_id === null && r.status !== 'cancelled' && soon(r));

    const live = process.argv.includes('--live');
    if (live) note('live run: only today\'s races');
    else {
      await syncCalendar(seasonCode, full, races, seasonRounds);
      await syncLockTimes(races, seasonRounds);
    }
    const failedRaces = await syncRaces(seasonCode, races, athletes, live);
    await syncScores(season, full);
    await syncCupStandings(season, seasonCode, races).catch((e) => note(`  ! world cup standings: ${e instanceof Error ? e.message : String(e)}`));
    if (!live) await syncCalendarFile(seasonRounds.map((r) => r.id));
    // Notifications never stop the import.
    await sendPushes(db, season, note).catch((e) => note(`  ! push: ${e instanceof Error ? e.message : String(e)}`));

    // The live import runs every 5 minutes: FIS not answering for a while is only a
    // warning (the next run reads the race again), so no failure email. Any other
    // problem, or FIS down during an hourly import, still makes the run fail.
    const fisDown = live ? failedRaces.filter((f) => f.error instanceof FisUnavailableError) : [];
    const broken = failedRaces.filter((f) => !fisDown.includes(f));
    if (fisDown.length > 0) {
      console.log(`::warning::FIS not answering for ${fisDown.length} race(s): read again at the next live import`);
    }
    if (broken.length > 0) note(`ERROR: ${broken.length} race(s) not read: ${broken.map((f) => f.raceId).join(', ')}`);
    must(
      await db
        .from('sync_runs')
        .update({ finished_at: new Date().toISOString(), ok: broken.length === 0, summary: { log } })
        .eq('id', run.id),
      'finish run',
    );
    if (broken.length > 0) process.exitCode = 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    note(`ERROR: ${message}`);
    await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: false, summary: { log } }).eq('id', run.id);
    process.exitCode = 1;
  }
}

void main();

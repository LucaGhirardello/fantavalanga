// Automatic import from FIS (phase 6). Runs every hour on GitHub Actions, or by
// hand with `npm run sync` (add `-- --full` to re-read the whole calendar).
//   1. calendar: exact start times, cancellations, official results, lock times;
//   2. start lists and results of races around today: links athletes to FIS,
//      adds new athletes (priced on the last two seasons), saves results;
//   3. recomputes athlete and team points for the whole season.
// Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (from .env or the environment).

import { createClient } from '@supabase/supabase-js';

import { hasResults, parseCalendar, parseCupPoints, parseEvent, parseRaceTable, type FisEntry, type FisRace } from '@/fis/parse';
import type { Database } from '@/lib/database.types';
import { athletePrice } from '@/scoring/price';
import { fetchCalendar, fetchCupPoints, fetchEvent, fetchRace } from '@/sync/fis-client';
import { matchAthlete, titleCase } from '@/sync/match';
import { toResultRows } from '@/sync/results';
import { computeAthleteScores, computeTeamRounds, toAthleteScoreRows, type SeasonData } from '@/sync/season-scores';

try {
  process.loadEnvFile('.env');
} catch {
  // On GitHub Actions the variables come from the repository secrets.
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY');
const db = createClient<Database>(url, key, { auth: { persistSession: false } });

const LOCK_MINUTES_BEFORE_FIRST_RACE = 30;
const RACE_WINDOW_DAYS = 3;
const DAY = 86_400_000;

type Athlete = Database['public']['Tables']['athletes']['Row'];
type DbRace = Database['public']['Tables']['races']['Row'];
type Round = Database['public']['Tables']['rounds']['Row'];
type RaceUpdate = Database['public']['Tables']['races']['Update'];
type AthleteUpdate = Database['public']['Tables']['athletes']['Update'];

const log: string[] = [];
const note = (line: string) => {
  log.push(line);
  console.log(line);
};

/** Data of a Supabase call, or an error naming what failed. */
function must<T>(result: { data: T; error: { message: string } | null }, what: string): NonNullable<T> {
  if (result.error) throw new Error(`${what}: ${result.error.message}`);
  return result.data as NonNullable<T>;
}

/** Calendar date of an ISO time in Italian time, e.g. "2026-10-24". */
const romeDate = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

function mondayOf(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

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
  if (fisRace.cancelled) update.status = 'cancelled';
  if (date && date !== race.race_date) {
    // Rescheduled race: it counts in the week it is actually run (SPEC 3.9).
    const round = rounds.find((r) => r.season === rounds[0].season && r.start_date === mondayOf(date));
    if (round) {
      update.race_date = date;
      update.round_id = round.id;
      note(`  race ${race.id} moved to ${date} (round ${round.number})`);
    } else {
      note(`  ! race ${race.id} moved to ${date}, but there is no round for that week`);
    }
  }
  const changed = Object.entries(update).some(([k, v]) => race[k as keyof DbRace] !== v);
  if (changed) {
    must(await db.from('races').update(update).eq('id', race.id), 'update race');
    Object.assign(race, update);
  }
}

/** Lock 30 minutes before the first race of each future round, once start times are known. */
async function syncLockTimes(races: DbRace[], rounds: Round[]) {
  const now = Date.now();
  for (const round of rounds) {
    if (round.lock_at && Date.parse(round.lock_at) <= now) continue; // already locked: never move it
    const starts = races
      .filter((r) => r.round_id === round.id && r.status !== 'cancelled' && r.start_time)
      .map((r) => Date.parse(r.start_time!));
    if (starts.length === 0) continue;
    const lockAt = new Date(Math.min(...starts) - LOCK_MINUTES_BEFORE_FIRST_RACE * 60_000).toISOString();
    if (round.lock_at && Date.parse(round.lock_at) === Date.parse(lockAt)) continue;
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
  const athlete = must(
    await db
      .from('athletes')
      .insert({
        first_name: entry.firstName,
        last_name: titleCase(entry.lastName),
        gender: race.gender,
        nation: entry.nation,
        disciplines: [race.discipline],
        price: athletePrice(prev, older),
        prev_season_points: prev,
        price_note: `Aggiunto in automatico dalla lista di partenza FIS (media ${seasonCode - 2}: ${older}, ${seasonCode - 1}: ${prev})`,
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

async function syncRaces(seasonCode: number, races: DbRace[], athletes: Athlete[]) {
  const now = Date.now();
  const due = races.filter(
    (r) =>
      r.fis_race_id &&
      r.status !== 'cancelled' &&
      Math.abs(Date.parse(`${r.race_date}T12:00:00Z`) - now) <= RACE_WINDOW_DAYS * DAY,
  );
  note(`races: ${due.length} start lists/results to read`);

  for (const race of due) {
    const entries = parseRaceTable(await fetchRace(race.fis_race_id!));
    if (entries.length === 0) continue;
    const ids = new Map<string, number>();
    for (const entry of entries) ids.set(entry.competitorId, (await resolveAthlete(entry, race, seasonCode, athletes)).id);

    if (!hasResults(entries)) {
      note(`  race ${race.id}: start list with ${entries.length} athletes`);
      continue;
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
}

// --- 3. Points -----------------------------------------------------------------

async function syncScores(season: string) {
  const rounds = must(await db.from('rounds').select('id, number').eq('season', season), 'read rounds');
  const roundIds = rounds.map((r) => r.id);
  const races = must(
    await db.from('races').select('id, round_id, race_date, discipline, country, is_finals, status').in('round_id', roundIds),
    'read races',
  );
  const raceIds = races.map((r) => r.id);
  const teams = must(await db.from('teams').select('id, first_round_id').eq('season', season), 'read teams');
  const teamIds = teams.map((t) => t.id);
  const data: SeasonData = {
    rounds,
    races,
    teams,
    results: must(
      await db
        .from('race_results')
        .select('race_id, athlete_id, bib, rank, status, run1_rank, run2_rank, gap_to_winner_ms, injury_dnf')
        .in('race_id', raceIds),
      'read results',
    ),
    athletes: must(await db.from('athletes').select('id, nation, had_wc_points_before'), 'read athletes'),
    jury: must(
      await db.from('jury_bonuses').select('race_id, athlete_id, code, points, created_at').in('race_id', raceIds),
      'read jury bonuses',
    ),
    members: must(
      await db.from('team_members').select('team_id, athlete_id, from_round, to_round').in('team_id', teamIds),
      'read team members',
    ),
    teamRounds: must(
      await db.from('team_rounds').select('team_id, round_id, captain_id, vice_id').in('team_id', teamIds),
      'read team rounds',
    ),
  };

  const scores = computeAthleteScores(data);
  const rows = toAthleteScoreRows(scores).map((r) => ({ ...r, computed_at: new Date().toISOString() }));
  must(await db.from('athlete_race_scores').delete().in('race_id', raceIds), 'clear athlete scores');
  if (rows.length > 0) must(await db.from('athlete_race_scores').insert(rows), 'save athlete scores');

  const teamRows = computeTeamRounds(data, scores);
  if (teamRows.length > 0) {
    must(await db.from('team_rounds').upsert(teamRows, { onConflict: 'team_id,round_id' }), 'save team points');
  }
  note(`points: ${rows.length} athlete scores, ${teamRows.length} team rounds`);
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

    await syncCalendar(seasonCode, full, races, seasonRounds);
    await syncLockTimes(races, seasonRounds);
    await syncRaces(seasonCode, races, athletes);
    await syncScores(season);

    must(
      await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: true, summary: { log } }).eq('id', run.id),
      'finish run',
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    note(`ERROR: ${message}`);
    await db.from('sync_runs').update({ finished_at: new Date().toISOString(), ok: false, summary: { log } }).eq('id', run.id);
    process.exitCode = 1;
  }
}

void main();

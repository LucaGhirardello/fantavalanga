// Data access for the admin panel. Writes rely on RLS: only admins can change
// game data, so the same calls fail for everyone else.

import { Platform } from 'react-native';

import type { Database } from '@/lib/database.types';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import {
  creditsFromInfo,
  fileNameFromInput,
  PHOTO_BUCKET,
  PHOTO_SIZE,
  squareCrop,
  THUMB_WIDTH,
  USER_AGENT,
  type CommonsImageInfo,
} from '@/photos/commons';
import type { CsvAthlete, CsvResultRow } from '@/sync/csv-results';
import { roundLockAt } from '@/sync/lock';
import { must, recomputeSeasonScores } from '@/sync/recompute';

import type { RaceRow } from './race-form';
import { byResult } from './race-label';

type Tables = Database['public']['Tables'];
export type JuryBonusType = Tables['jury_bonus_types']['Row'];
export type SyncRun = Tables['sync_runs']['Row'];

export interface AdminRace {
  id: number;
  race_date: string;
  start_time: string | null;
  location: string;
  discipline: string;
  gender: string;
  status: string;
  results_official: boolean;
  round_number: number;
}

export interface AdminResult {
  athlete_id: number;
  name: string;
  nation: string;
  bib: number | null;
  rank: number | null;
  status: string;
  injury_dnf: boolean;
}

export interface AdminJuryBonus {
  id: number;
  athlete_id: number;
  athlete_name: string;
  code: string;
  label: string;
  points: number;
  evidence_url: string;
  source: string;
  created_at: string;
}

export interface AdminAthlete {
  id: number;
  first_name: string;
  last_name: string;
  gender: string;
  nation: string;
  price: number;
  price_note: string | null;
  active: boolean;
  has_raced: boolean;
  disciplines: string[];
  popularity: number;
  photo_path: string | null;
  photo_file: string | null;
  photo_author: string | null;
  photo_license: string | null;
  photo_mode: string;
}

const fullName = (a: { first_name: string; last_name: string } | null) => (a ? `${a.first_name} ${a.last_name}` : '?');

export async function currentSeason(): Promise<string> {
  return await fetchCurrentSeason();
}

export async function loadRaces(): Promise<AdminRace[]> {
  const season = await currentSeason();
  const rows = must(
    await supabase
      .from('races')
      .select('id, race_date, start_time, location, discipline, gender, status, results_official, rounds!inner(number, season)')
      .eq('rounds.season', season)
      .order('race_date')
      .order('id'),
    'read races',
  );
  return rows.map(({ rounds, ...race }) => ({ ...race, round_number: rounds.number }));
}

export async function loadRace(raceId: number) {
  const race = must(
    await supabase
      .from('races')
      .select('id, race_date, start_time, location, discipline, gender, status, results_official, rounds!inner(number)')
      .eq('id', raceId)
      .single(),
    'read race',
  );
  const results = must(
    await supabase
      .from('race_results')
      .select('athlete_id, bib, rank, status, injury_dnf, athletes(first_name, last_name, nation)')
      .eq('race_id', raceId),
    'read results',
  );
  const jury = must(
    await supabase
      .from('jury_bonuses')
      .select('id, athlete_id, code, points, evidence_url, source, created_at, athletes(first_name, last_name), jury_bonus_types(label)')
      .eq('race_id', raceId)
      .order('created_at'),
    'read jury bonuses',
  );
  const { rounds, ...rest } = race;
  return {
    race: { ...rest, round_number: rounds.number } as AdminRace,
    results: results
      .map((r) => ({
        athlete_id: r.athlete_id,
        name: fullName(r.athletes),
        nation: r.athletes?.nation ?? '',
        bib: r.bib,
        rank: r.rank,
        status: r.status,
        injury_dnf: r.injury_dnf,
      }))
      .sort(byResult),
    jury: jury.map((j) => ({
      id: j.id,
      athlete_id: j.athlete_id,
      athlete_name: fullName(j.athletes),
      code: j.code,
      label: j.jury_bonus_types?.label ?? j.code,
      points: j.points,
      evidence_url: j.evidence_url,
      source: j.source,
      created_at: j.created_at,
    })) as AdminJuryBonus[],
  };
}

export async function setInjuryDnf(raceId: number, athleteId: number, injury: boolean) {
  must(
    await supabase.from('race_results').update({ injury_dnf: injury }).eq('race_id', raceId).eq('athlete_id', athleteId),
    'save injury',
  );
}

export async function addJuryBonus(raceId: number, athleteId: number, type: JuryBonusType, evidenceUrl: string) {
  must(
    await supabase.from('jury_bonuses').insert({
      race_id: raceId,
      athlete_id: athleteId,
      code: type.code,
      points: type.points,
      evidence_url: evidenceUrl,
      source: 'admin',
    }),
    'save jury bonus',
  );
}

export async function deleteJuryBonus(id: number) {
  must(await supabase.from('jury_bonuses').delete().eq('id', id), 'delete jury bonus');
}

export async function loadCatalog(): Promise<JuryBonusType[]> {
  return must(await supabase.from('jury_bonus_types').select('*').order('sort_order').order('code'), 'read catalog');
}

export async function saveBonusType(type: Omit<JuryBonusType, 'updated_at'>, isNew: boolean) {
  const row = { ...type, updated_at: new Date().toISOString() };
  if (isNew) must(await supabase.from('jury_bonus_types').insert(row), 'add bonus');
  else must(await supabase.from('jury_bonus_types').update(row).eq('code', type.code), 'save bonus');
}

export async function loadAthletes(): Promise<AdminAthlete[]> {
  const base = 'id, first_name, last_name, gender, nation, price, price_note, active, disciplines, popularity';
  let found = await supabase
    .from('athletes')
    .select(`${base}, photo_path, photo_file, photo_author, photo_license, photo_mode`)
    .order('last_name')
    .range(0, 1999);
  // Database without the photo columns yet (migration not applied): no photos.
  if (found.error?.code === '42703') {
    const plain = await supabase.from('athletes').select(base).order('last_name').range(0, 1999);
    found = {
      ...plain,
      data: plain.data?.map((a) => ({ ...a, photo_path: null, photo_file: null, photo_author: null, photo_license: null, photo_mode: 'auto' })) ?? null,
    } as unknown as typeof found;
  }
  const athletes = must(found, 'read athletes');
  // Athletes who already have a result: their price is final (SPEC 3.2).
  const raced = new Set<number>();
  for (let from = 0; ; from += 1000) {
    const chunk = must(
      await supabase.from('race_results').select('athlete_id').order('race_id').order('athlete_id').range(from, from + 999),
      'read results',
    );
    for (const r of chunk) raced.add(r.athlete_id);
    if (chunk.length < 1000) break;
  }
  return athletes.map((a) => ({ ...a, has_raced: raced.has(a.id) }));
}

export async function saveAthlete(id: number, patch: { price?: number; price_note?: string | null; active?: boolean }) {
  must(await supabase.from('athletes').update(patch).eq('id', id), 'save athlete');
}

export async function loadRuns(): Promise<SyncRun[]> {
  return must(await supabase.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(30), 'read runs');
}

export async function recomputeNow() {
  return recomputeSeasonScores(supabase, await currentSeason());
}

// --- Calendar corrections -------------------------------------------------------

export type RaceRecord = Tables['races']['Row'];

export async function loadSeasonRounds() {
  const season = await currentSeason();
  return must(
    await supabase.from('rounds').select('id, number, start_date, lock_at').eq('season', season).order('number'),
    'read rounds',
  );
}

export async function loadRaceForEdit(raceId: number | null) {
  const rounds = await loadSeasonRounds();
  if (raceId === null) return { race: null, rounds, hasResults: false };
  const race = must(await supabase.from('races').select('*').eq('id', raceId).single(), 'read race');
  const results = must(
    await supabase.from('race_results').select('athlete_id').eq('race_id', raceId).limit(1),
    'read results',
  );
  return { race, rounds, hasResults: results.length > 0 };
}

/** Moves the lock time of rounds not locked yet, after their races changed. */
async function refreshLocks(roundIds: number[]) {
  const now = Date.now();
  for (const roundId of new Set(roundIds)) {
    const round = must(await supabase.from('rounds').select('id, lock_at').eq('id', roundId).single(), 'read round');
    if (round.lock_at && Date.parse(round.lock_at) <= now) continue; // already locked: never move it
    const races = must(
      await supabase.from('races').select('race_date, start_time, status').eq('round_id', roundId),
      'read races',
    );
    const lockAt = roundLockAt(races);
    if (lockAt && (!round.lock_at || Date.parse(lockAt) !== Date.parse(round.lock_at))) {
      must(await supabase.from('rounds').update({ lock_at: lockAt }).eq('id', roundId), 'save lock time');
    }
  }
}

/** Saves a new or corrected race; returns its id. */
export async function saveRace(raceId: number | null, row: RaceRow, status: string, previousRoundId: number | null) {
  let id = raceId;
  if (id === null) {
    id = must(await supabase.from('races').insert({ ...row, status }).select('id').single(), 'add race').id;
  } else {
    must(await supabase.from('races').update({ ...row, status }).eq('id', id), 'save race');
  }
  await refreshLocks(previousRoundId === null ? [row.round_id] : [row.round_id, previousRoundId]);
  return id;
}

/** Deletes a race without results (with results, cancel it instead). */
export async function deleteRace(raceId: number, roundId: number) {
  const results = must(await supabase.from('race_results').select('athlete_id').eq('race_id', raceId).limit(1), 'read results');
  if (results.length > 0) throw new Error('has_results');
  must(await supabase.from('races').delete().eq('id', raceId), 'delete race');
  await refreshLocks([roundId]);
}

// --- Results from CSV (fallback when FIS cannot be read) --------------------------

export async function loadCsvContext(raceId: number) {
  const race = must(
    await supabase.from('races').select('id, location, discipline, gender, status, results_official').eq('id', raceId).single(),
    'read race',
  );
  const athletes: CsvAthlete[] = [];
  for (let from = 0; ; from += 1000) {
    const chunk = must(
      await supabase.from('athletes').select('id, first_name, last_name, nation, fis_code').order('id').range(from, from + 999),
      'read athletes',
    );
    athletes.push(...chunk);
    if (chunk.length < 1000) break;
  }
  return { race, athletes };
}

/** Replaces the results of a race, marks it completed and recomputes the points. */
export async function saveCsvResults(raceId: number, rows: CsvResultRow[], official: boolean, cancelled: boolean) {
  // Upsert keeps what the CSV does not have (injury flag set by the admin).
  must(
    await supabase.from('race_results').upsert(
      rows.map((r) => ({ ...r, race_id: raceId })),
      { onConflict: 'race_id,athlete_id' },
    ),
    'save results',
  );
  const existing = must(await supabase.from('race_results').select('athlete_id').eq('race_id', raceId), 'read results');
  const stale = existing.map((r) => r.athlete_id).filter((id) => !rows.some((r) => r.athlete_id === id));
  if (stale.length > 0) {
    must(await supabase.from('race_results').delete().eq('race_id', raceId).in('athlete_id', stale), 'remove old results');
  }
  must(
    await supabase
      .from('races')
      .update({ status: cancelled ? 'cancelled' : 'completed', results_official: official })
      .eq('id', raceId),
    'complete race',
  );
  return recomputeNow();
}

/** Active athletes of one gender, for awarding a jury bonus before the results arrive. */
export async function loadGenderAthletes(gender: string) {
  return must(
    await supabase
      .from('athletes')
      .select('id, first_name, last_name, nation')
      .eq('gender', gender)
      .eq('active', true)
      .order('popularity', { ascending: false })
      .range(0, 999),
    'read athletes',
  );
}

// --- Athlete photos (Wikimedia Commons only) -----------------------------------

const NO_PHOTO = {
  photo_path: null,
  photo_file: null,
  photo_author: null,
  photo_license: null,
  photo_license_url: null,
  photo_page_url: null,
};

/** Removes the photo: initials from now on, and the weekly import will not add one back. */
export async function removePhoto(athlete: Pick<AdminAthlete, 'id' | 'photo_path'>) {
  if (athlete.photo_path) await supabase.storage.from(PHOTO_BUCKET).remove([athlete.photo_path]);
  must(
    await supabase
      .from('athletes')
      .update({ ...NO_PHOTO, photo_mode: 'none', photo_updated_at: new Date().toISOString() })
      .eq('id', athlete.id),
    'remove photo',
  );
}

/** Back to the automatic photo (Wikidata): the weekly import sets it on its next run. */
export async function automaticPhoto(id: number) {
  must(await supabase.from('athletes').update({ photo_mode: 'auto', photo_file: null }).eq('id', id), 'automatic photo');
}

/**
 * Replaces the photo with another Commons file chosen by the admin: credits from
 * the Commons API, thumbnail cropped square in the browser, stored like the others.
 * Web only (uses the browser's canvas).
 */
export async function replacePhoto(athlete: Pick<AdminAthlete, 'id' | 'photo_path'>, input: string) {
  const file = fileNameFromInput(input);
  if (!file) throw new Error('not_commons');
  if (Platform.OS !== 'web') throw new Error('web_only');

  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    origin: '*',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime',
    iiurlwidth: String(THUMB_WIDTH),
    iiextmetadatafilter: 'Artist|Credit|LicenseShortName|UsageTerms|LicenseUrl',
    titles: `File:${file}`,
  });
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'Api-User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`Commons: HTTP ${response.status}`);
  const json = (await response.json()) as { query?: { pages?: CommonsImageInfo[] } };
  const page = json.query?.pages?.[0];
  const credits = page ? creditsFromInfo(page) : null;
  if (!credits) throw new Error('no_license');

  const image = await fetch(credits.thumbUrl);
  if (!image.ok) throw new Error(`thumbnail: HTTP ${image.status}`);
  const bitmap = await createImageBitmap(await image.blob());
  const crop = squareCrop(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_SIZE;
  canvas.height = PHOTO_SIZE;
  canvas.getContext('2d')!.drawImage(bitmap, crop.left, crop.top, crop.size, crop.size, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  const jpeg = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('jpeg'))), 'image/jpeg', 0.85),
  );

  const path = `${athlete.id}/m-${Date.now().toString(36)}.jpg`;
  const upload = await supabase.storage
    .from(PHOTO_BUCKET)
    .upload(path, jpeg, { contentType: 'image/jpeg', cacheControl: '31536000' });
  if (upload.error) throw new Error(upload.error.message);
  must(
    await supabase
      .from('athletes')
      .update({
        photo_path: path,
        photo_file: credits.file,
        photo_author: credits.author,
        photo_license: credits.license,
        photo_license_url: credits.licenseUrl,
        photo_page_url: credits.pageUrl,
        photo_mode: 'manual',
        photo_updated_at: new Date().toISOString(),
      })
      .eq('id', athlete.id),
    'save photo',
  );
  if (athlete.photo_path && athlete.photo_path !== path) await supabase.storage.from(PHOTO_BUCKET).remove([athlete.photo_path]);
}

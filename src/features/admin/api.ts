// Data access for the admin panel. Writes rely on RLS: only admins can change
// game data, so the same calls fail for everyone else.

import type { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { must, recomputeSeasonScores } from '@/sync/recompute';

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
}

const fullName = (a: { first_name: string; last_name: string } | null) => (a ? `${a.first_name} ${a.last_name}` : '?');

export async function currentSeason(): Promise<string> {
  return must(await supabase.rpc('current_season'), 'read season');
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
  const athletes = must(
    await supabase
      .from('athletes')
      .select('id, first_name, last_name, gender, nation, price, price_note, active')
      .order('last_name')
      .range(0, 1999),
    'read athletes',
  );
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

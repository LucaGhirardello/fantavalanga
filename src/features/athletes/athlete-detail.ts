import type { ScoreItem } from '@/scoring';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

/** One athlete for the athlete card: data, photo credits and this season's races with points. */
export async function loadAthleteCard(id: number) {
  const season = await fetchCurrentSeason();
  const base = 'id, first_name, last_name, gender, nation, disciplines, price, popularity, active';
  let found = await supabase
    .from('athletes')
    .select(`${base}, photo_path, photo_file, photo_author, photo_license, photo_license_url, photo_page_url, photo_mode`)
    .eq('id', id)
    .single();
  // Database without the photo columns yet (migration not applied): no photo.
  if (found.error?.code === '42703') {
    found = (await supabase.from('athletes').select(base).eq('id', id).single()) as unknown as typeof found;
  }
  const athlete = must(found, 'read athlete');
  // Card data (A2), read apart so the card still works before the migration is applied.
  const bio = await supabase
    .from('athletes')
    .select('birth_date, height_cm, skis, wc_first_season, wc_wins, wc_podiums, wc_best_rank, crystal_globes, wsc_medals, owg_medals')
    .eq('id', id)
    .maybeSingle();
  const [scores, results] = await Promise.all([
    supabase
      .from('athlete_race_scores')
      .select('race_id, total, breakdown, races!inner(race_date, location, discipline, gender, rounds!inner(season))')
      .eq('athlete_id', id)
      .eq('races.rounds.season', season),
    supabase.from('race_results').select('race_id, rank, status').eq('athlete_id', id),
  ]).then(([a, b]) => [must(a, 'read scores'), must(b, 'read results')] as const);
  const resultOf = new Map(results.map((r) => [r.race_id, r]));
  const races = scores
    .map((s) => ({
      raceId: s.race_id,
      date: s.races.race_date,
      location: s.races.location,
      discipline: s.races.discipline,
      gender: s.races.gender,
      total: s.total,
      items: (s.breakdown as unknown as ScoreItem[]).filter((i) => i.code !== 'BASE'),
      rank: resultOf.get(s.race_id)?.rank ?? null,
      status: resultOf.get(s.race_id)?.status ?? 'OK',
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { athlete, bio: bio.error ? null : bio.data, races, points: races.reduce((sum, r) => sum + r.total, 0) };
}

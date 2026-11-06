import type { ScoreItem } from '@/scoring';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

/** One athlete for the athlete card: data, photo credits and this season's races with points. */
export async function loadAthleteCard(id: number) {
  const season = await fetchCurrentSeason();
  const athlete = must(
    await supabase
      .from('athletes')
      .select(
        'id, first_name, last_name, gender, nation, disciplines, price, popularity, active, photo_path, photo_file, photo_author, photo_license, photo_license_url, photo_page_url, photo_mode',
      )
      .eq('id', id)
      .single(),
    'read athlete',
  );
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
  return { athlete, races, points: races.reduce((sum, r) => sum + r.total, 0) };
}

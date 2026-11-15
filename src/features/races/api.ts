import type { ScoreItem } from '@/scoring';
import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must } from '@/sync/recompute';

import { raceRows } from './race-detail';

export interface CalendarRace {
  id: number;
  round_id: number;
  race_date: string;
  start_time: string | null;
  run2_time: string | null;
  location: string;
  country: string;
  discipline: string;
  gender: string;
  status: string;
  results_official: boolean;
  is_world_champs: boolean;
  is_finals: boolean;
  /** Scene of the venue (H2), "normale" when none. */
  sfondo: string;
}

/** All the rounds of the season with their races (public data). */
export async function loadCalendar() {
  const season = await fetchCurrentSeason();
  const rounds = must(
    await supabase.from('rounds').select('id, number, start_date, end_date, lock_at').eq('season', season).order('number'),
    'read rounds',
  );
  const races: CalendarRace[] = must(
    await supabase
      .from('races')
      .select('id, round_id, race_date, start_time, run2_time, location, country, discipline, gender, status, results_official, is_world_champs, is_finals, sfondo')
      .in('round_id', rounds.map((r) => r.id))
      .order('race_date')
      .order('start_time', { nullsFirst: false }),
    'read races',
  );
  return rounds.map((round) => ({ ...round, races: races.filter((r) => r.round_id === round.id) }));
}

/** One race: details, start list, results with points, jury bonuses (public data). */
export async function loadRaceDetail(raceId: number) {
  const [race, results, scores, jury, startList] = await Promise.all([
    supabase
      .from('races')
      .select(
        'id, race_date, start_time, run2_time, watch_channel, watch_url, location, discipline, gender, status, results_official, is_world_champs, is_finals, rounds(number)',
      )
      .eq('id', raceId)
      .single(),
    supabase
      .from('race_results')
      .select('athlete_id, bib, rank, status, injury_dnf, athletes(first_name, last_name, nation)')
      .eq('race_id', raceId),
    supabase.from('athlete_race_scores').select('athlete_id, total, breakdown').eq('race_id', raceId),
    supabase.from('jury_bonus_types').select('code, label'),
    supabase.from('race_start_list').select('athlete_id, bib, athletes(first_name, last_name, nation)').eq('race_id', raceId).order('bib'),
  ]);
  const raceRow = must(race, 'read race');
  return {
    race: { ...raceRow, round_number: raceRow.rounds?.number ?? null },
    rows: raceRows(
      must(results, 'read results').map((r) => ({
        athlete_id: r.athlete_id,
        name: r.athletes ? `${r.athletes.first_name} ${r.athletes.last_name}` : '?',
        nation: r.athletes?.nation ?? '',
        bib: r.bib,
        rank: r.rank,
        status: r.status,
        injury_dnf: r.injury_dnf,
      })),
      must(scores, 'read scores').map((s) => ({ ...s, breakdown: s.breakdown as unknown as ScoreItem[] })),
    ),
    startList: must(startList, 'read start list').map((r) => ({
      athlete_id: r.athlete_id,
      bib: r.bib,
      name: r.athletes ? `${r.athletes.first_name} ${r.athletes.last_name}` : '?',
      nation: r.athletes?.nation ?? '',
    })),
    juryLabels: Object.fromEntries(must(jury, 'read bonus names').map((c) => [c.code, c.label])) as Record<string, string>,
  };
}

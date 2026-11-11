import { useEffect, useState } from 'react';

import { fetchCurrentSeason } from '@/lib/season';
import { supabase } from '@/lib/supabase';
import { must, readAll } from '@/sync/recompute';

import type { AthleteStats } from './filter';
import { computeStats, type UpcomingRace } from './stats-core';

export { computeStats, racesLeft, type UpcomingRace } from './stats-core';

/** Today in Italy, as YYYY-MM-DD. */
export const todayInItaly = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' });

export interface SeasonStats {
  stats: Map<number, AthleteStats>;
  upcoming: UpcomingRace[];
}

let cache: Promise<SeasonStats> | null = null;

async function fetchStats(): Promise<SeasonStats> {
  const season = await fetchCurrentSeason();
  const today = todayInItaly();
  const [scores, races] = await Promise.all([
    readAll(
      (from, to) =>
        supabase
          .from('athlete_race_scores')
          .select('athlete_id, total, race_id, races!inner(race_date, rounds!inner(season))')
          .eq('races.rounds.season', season)
          .order('race_id')
          .range(from, to),
      'read scores',
    ),
    supabase
      .from('races')
      .select('gender, discipline, race_date, status, rounds!inner(season)')
      .eq('rounds.season', season)
      .gte('race_date', today)
      .neq('status', 'cancelled')
      .then((r) => must(r, 'read races')),
  ]);
  return {
    stats: computeStats(scores.map((s) => ({ athlete_id: s.athlete_id, total: s.total, date: s.races.race_date }))),
    upcoming: races.map((r) => ({ gender: r.gender, discipline: r.discipline })),
  };
}

/** This season's numbers of every athlete, loaded once and shared (empty while loading or on error). */
export function useSeasonStats(): SeasonStats {
  const [value, setValue] = useState<SeasonStats>({ stats: new Map(), upcoming: [] });
  useEffect(() => {
    let active = true;
    cache ??= fetchStats();
    cache.then((v) => active && setValue(v)).catch(() => {
      cache = null;
    });
    return () => {
      active = false;
    };
  }, []);
  return value;
}

import { supabase } from './supabase';

/**
 * The current season (the latest in the calendar, e.g. "2026/27"), read from the
 * public rounds table. (The database function current_season() is reserved for
 * server-side code: the app may not call it.)
 */
export async function fetchCurrentSeason(): Promise<string> {
  const { data, error } = await supabase.from('rounds').select('season').order('season', { ascending: false }).limit(1);
  if (error) throw new Error(`read season: ${error.message}`);
  if (!data || data.length === 0) throw new Error('read season: no rounds');
  return data[0].season;
}

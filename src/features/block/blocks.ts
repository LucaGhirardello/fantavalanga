import { useEffect, useState } from 'react';

import { strings } from '@/constants/strings';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

/**
 * Players you blocked (App Store guideline 1.2, 23/12/2026): their teams and the leagues
 * they created, as read from my_blocks(). Shared by every screen; read again on sign-in
 * and after each block or unblock, so every list updates at once.
 */
export interface Blocks {
  teams: ReadonlySet<number>;
  leagues: ReadonlySet<number>;
}

const EMPTY: Blocks = { teams: new Set(), leagues: new Set() };
let current: Blocks = EMPTY;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();

function set(next: Blocks) {
  current = next;
  listeners.forEach((l) => l());
}

async function refresh() {
  const { data, error } = await supabase.rpc('my_blocks');
  if (error || !data) return;
  const v = data as { teams?: number[]; leagues?: number[] };
  set({ teams: new Set(v.teams ?? []), leagues: new Set(v.leagues ?? []) });
}

/** Blocks the player who owns this team; their content is hidden only for you. */
export async function blockTeam(teamId: number) {
  const { error } = await supabase.rpc('block_team', { p_team_id: teamId });
  if (error) throw error;
  await refresh();
}

export async function unblockTeam(teamId: number) {
  const { error } = await supabase.rpc('unblock_team', { p_team_id: teamId });
  if (error) throw error;
  await refresh();
}

export function useBlocks(): Blocks {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [, setVersion] = useState(0);

  useEffect(() => {
    const update = () => setVersion((v) => v + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  useEffect(() => {
    if (userId === loadedFor) return;
    loadedFor = userId;
    if (userId === null) set(EMPTY);
    else void refresh();
  }, [userId]);

  return current;
}

/** The name to show for a team: a neutral one if its player is blocked. */
export function shownTeamName(blocks: Blocks, teamId: number, name: string) {
  return blocks.teams.has(teamId) ? strings.block.hiddenTeam : name;
}

export function shownLeagueName(blocks: Blocks, leagueId: number, name: string) {
  return blocks.leagues.has(leagueId) ? strings.block.hiddenLeague : name;
}

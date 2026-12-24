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

let readAt = 0;
const FRESH_MS = 60_000;

/** Reads the blocks again; false if the read failed (no network), so it is retried. */
async function refresh(): Promise<boolean> {
  const forUser = loadedFor;
  const { data, error } = await supabase.rpc('my_blocks');
  // Signed out or switched account meanwhile: this answer is someone else's.
  if (forUser !== loadedFor) return true;
  if (error || !data) return false;
  const v = data as { teams?: number[]; leagues?: number[] };
  readAt = Date.now();
  set({ teams: new Set(v.teams ?? []), leagues: new Set(v.leagues ?? []) });
  return true;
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

  // On sign-in, and again on each screen that uses it once the list is a minute old
  // (new teams or leagues of a blocked player); a failed read is retried in 15 s.
  useEffect(() => {
    if (userId !== loadedFor) {
      loadedFor = userId;
      readAt = 0;
      if (userId === null) {
        set(EMPTY);
        return;
      }
    }
    if (userId === null || Date.now() - readAt < FRESH_MS) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = () =>
      void refresh().then((ok) => {
        if (!ok) timer = setTimeout(attempt, 15_000);
      });
    attempt();
    return () => clearTimeout(timer);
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

/** A league as you see it: created by a player you blocked, a neutral name and no photo. */
export function shownLeague<T extends { id: number; name: string; foto_url?: string | null }>(blocks: Blocks, league: T): T {
  return blocks.leagues.has(league.id) ? { ...league, name: strings.block.hiddenLeague, foto_url: null } : league;
}

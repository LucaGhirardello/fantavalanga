import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { pickHaptic, selectionHaptic, tapHaptic } from '@/lib/haptics';
import { strings } from '@/constants/strings';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { BUDGET } from './rules';

/** Shape of my_team_state() (supabase/migrations/20261025090000_team_management.sql). */
export interface TeamState {
  team: { id: number; name: string; joker_used: boolean; first_round_number: number | null } | null;
  round: { id: number; number: number; start_date: string; end_date: string; lock_at: string } | null;
  editable?: boolean;
  unlock_at?: string | null;
  lineup?: { athlete_id: number; purchase_price: number }[];
  previous_lineup?: number[] | null;
  captain_id?: number | null;
  vice_id?: number | null;
  free_transfers?: number | null;
  transfers_used?: number;
  joker_this_round?: boolean;
}

export interface Draft {
  athleteIds: number[];
  captainId: number | null;
}

type ErrorCode = keyof typeof strings.team.errors;

interface TeamContextValue {
  state: TeamState | null;
  /** Public URL of the team photo (A8 of 16/11), null without one. */
  photoUrl: string | null;
  /** After uploading or removing the photo. */
  setPhotoUrl: (url: string | null) => void;
  /** Snowflakes to spend: 100 plus the extra ones the admin may give a team (23/11/2026). */
  budget: number;
  status: 'idle' | 'loading' | 'ready' | 'error';
  draft: Draft;
  dirty: boolean;
  saving: boolean;
  error: ErrorCode | null;
  reload: () => Promise<void>;
  createTeam: (name: string) => Promise<void>;
  add: (athleteId: number) => void;
  remove: (athleteId: number) => void;
  setCaptain: (athleteId: number) => void;
  /** Replaces the whole lineup (e.g. "Fammi una squadra"); the captain is kept if still in it. */
  setLineup: (athleteIds: number[]) => void;
  reset: () => void;
  save: () => Promise<boolean>;
}

const EMPTY_DRAFT: Draft = { athleteIds: [], captainId: null };

const draftFrom = (state: TeamState | null): Draft => ({
  athleteIds: state?.lineup?.map((l) => l.athlete_id) ?? [],
  captainId: state?.captain_id ?? null,
});

const sameDraft = (a: Draft, b: Draft) =>
  a.captainId === b.captainId &&
  a.athleteIds.length === b.athleteIds.length &&
  a.athleteIds.every((id) => b.athleteIds.includes(id));

// Server errors are raised as short codes (e.g. 'over_budget').
const errorCode = (message: string | undefined): ErrorCode =>
  message && message in strings.team.errors ? (message as ErrorCode) : 'unknown';

const TeamContext = createContext<TeamContextValue | null>(null);

/** Loads the signed-in user's team and keeps the unsaved changes (the draft). */
export function TeamProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [state, setState] = useState<TeamState | null>(null);
  const [status, setStatus] = useState<TeamContextValue['status']>('idle');
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [extraBudget, setExtraBudget] = useState(0);

  const apply = useCallback((next: TeamState) => {
    setState(next);
    setDraft(draftFrom(next));
    setStatus('ready');
  }, []);

  const reload = useCallback(async () => {
    setStatus('loading');
    const { data, error: rpcError } = await supabase.rpc('my_team_state');
    if (rpcError) {
      setStatus('error');
      return;
    }
    apply(data as unknown as TeamState);
  }, [apply]);

  useEffect(() => {
    if (session) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- load the team after sign-in
      reload();
    } else {
      setState(null);
      setDraft(EMPTY_DRAFT);
      setStatus('idle');
    }
  }, [session, reload]);

  const createTeam = useCallback(
    async (name: string) => {
      setSaving(true);
      setError(null);
      const { data, error: rpcError } = await supabase.rpc('create_team', { p_name: name });
      setSaving(false);
      if (rpcError) setError(errorCode(rpcError.message));
      else apply(data as unknown as TeamState);
    },
    [apply],
  );

  // Optimistic save (S7): the saved team shows at once; if the server says no,
  // the previous team and the unsaved changes come back with a clear message.
  const save = useCallback(async () => {
    if (!state) return false;
    const before = state;
    const prices = new Map(before.lineup?.map((l) => [l.athlete_id, l.purchase_price]) ?? []);
    setState({
      ...before,
      lineup: draft.athleteIds.map((id) => ({ athlete_id: id, purchase_price: prices.get(id) ?? 0 })),
      captain_id: draft.captainId,
    });
    setSaving(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc('save_lineup', {
      p_athlete_ids: draft.athleteIds,
      p_captain_id: draft.captainId as number,
      // No vice-captain and no joker since 06/11/2026: the new server ignores them.
      // Until migration 20261106090000 is applied the old server still wants a
      // vice different from the captain, so any other athlete is sent.
      p_vice_id: draft.athleteIds.find((id) => id !== draft.captainId) ?? null,
      p_use_joker: false,
    });
    setSaving(false);
    if (rpcError) {
      setState(before);
      setError(errorCode(rpcError.message) === 'unknown' ? 'save_failed' : errorCode(rpcError.message));
      return false;
    }
    apply(data as unknown as TeamState);
    return true;
  }, [state, draft, apply]);

  // The photo and the extra snowflakes are read apart: my_team_state() does not return
  // them (A8, 16/11/2026; admin tools, 23/11/2026). "*" so that it works before and after
  // the migration that adds extra_budget. Read again after every save or reload.
  const teamId = state?.team?.id ?? null;
  useEffect(() => {
    if (teamId === null) return;
    let active = true;
    supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        setPhotoUrl(data?.foto_url ?? null);
        setExtraBudget(data?.extra_budget ?? 0);
      });
    return () => {
      active = false;
    };
  }, [teamId, state]);

  const value = useMemo<TeamContextValue>(
    () => ({
      state,
      photoUrl,
      setPhotoUrl,
      budget: BUDGET + extraBudget,
      status,
      draft,
      dirty: !sameDraft(draft, draftFrom(state)),
      saving,
      error,
      reload,
      createTeam,
      save,
      // A light tap on every pick (Apple's guidelines, 18/11).
      add: (id) => {
        pickHaptic();
        setDraft((d) => (d.athleteIds.includes(id) ? d : { ...d, athleteIds: [...d.athleteIds, id] }));
      },
      remove: (id) => {
        tapHaptic();
        setDraft((d) => ({
          ...d,
          athleteIds: d.athleteIds.filter((x) => x !== id),
          captainId: d.captainId === id ? null : d.captainId,
        }));
      },
      setCaptain: (id) => {
        selectionHaptic();
        setDraft((d) => ({ ...d, captainId: id }));
      },
      setLineup: (ids) => setDraft((d) => ({ athleteIds: ids, captainId: d.captainId !== null && ids.includes(d.captainId) ? d.captainId : null })),
      reset: () => {
        setDraft(draftFrom(state));
        setError(null);
      },
    }),
    [state, photoUrl, extraBudget, status, draft, saving, error, reload, createTeam, save],
  );

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamContextValue {
  const value = useContext(TeamContext);
  if (!value) throw new Error('useTeam must be used inside TeamProvider');
  return value;
}

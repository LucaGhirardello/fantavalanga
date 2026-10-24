import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { strings } from '@/constants/strings';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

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
  penalty?: number;
  joker_this_round?: boolean;
}

export interface Draft {
  athleteIds: number[];
  captainId: number | null;
  viceId: number | null;
  useJoker: boolean;
}

type ErrorCode = keyof typeof strings.team.errors;

interface TeamContextValue {
  state: TeamState | null;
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
  setVice: (athleteId: number) => void;
  setUseJoker: (useJoker: boolean) => void;
  reset: () => void;
  save: () => Promise<boolean>;
}

const EMPTY_DRAFT: Draft = { athleteIds: [], captainId: null, viceId: null, useJoker: false };

const draftFrom = (state: TeamState | null): Draft => ({
  athleteIds: state?.lineup?.map((l) => l.athlete_id) ?? [],
  captainId: state?.captain_id ?? null,
  viceId: state?.vice_id ?? null,
  useJoker: state?.joker_this_round ?? false,
});

const sameDraft = (a: Draft, b: Draft) =>
  a.captainId === b.captainId &&
  a.viceId === b.viceId &&
  a.useJoker === b.useJoker &&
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

  const save = useCallback(async () => {
    setSaving(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc('save_lineup', {
      p_athlete_ids: draft.athleteIds,
      p_captain_id: draft.captainId as number,
      p_vice_id: draft.viceId as number,
      p_use_joker: draft.useJoker,
    });
    setSaving(false);
    if (rpcError) {
      setError(errorCode(rpcError.message));
      return false;
    }
    apply(data as unknown as TeamState);
    return true;
  }, [draft, apply]);

  const value = useMemo<TeamContextValue>(
    () => ({
      state,
      status,
      draft,
      dirty: !sameDraft(draft, draftFrom(state)),
      saving,
      error,
      reload,
      createTeam,
      save,
      add: (id) => setDraft((d) => (d.athleteIds.includes(id) ? d : { ...d, athleteIds: [...d.athleteIds, id] })),
      remove: (id) =>
        setDraft((d) => ({
          ...d,
          athleteIds: d.athleteIds.filter((x) => x !== id),
          captainId: d.captainId === id ? null : d.captainId,
          viceId: d.viceId === id ? null : d.viceId,
        })),
      setCaptain: (id) => setDraft((d) => ({ ...d, captainId: id, viceId: d.viceId === id ? null : d.viceId })),
      setVice: (id) => setDraft((d) => ({ ...d, viceId: id, captainId: d.captainId === id ? null : d.captainId })),
      setUseJoker: (useJoker) => setDraft((d) => ({ ...d, useJoker })),
      reset: () => {
        setDraft(draftFrom(state));
        setError(null);
      },
    }),
    [state, status, draft, saving, error, reload, createTeam, save],
  );

  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export function useTeam(): TeamContextValue {
  const value = useContext(TeamContext);
  if (!value) throw new Error('useTeam must be used inside TeamProvider');
  return value;
}

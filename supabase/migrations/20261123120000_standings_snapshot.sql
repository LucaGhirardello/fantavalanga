-- L5 (load test of 23/11/2026): the general standings were computed from scratch, over
-- every team, each time someone opened them. With 1,000 openings in a minute after a
-- race the database queued up (p95 about 4 s, worst 15 s, and everything else slowed
-- down with it). Now they are computed once, after every points recompute, and kept in
-- a table; season_standings() reads that table (team names stay live, so a renamed team
-- shows its new name at once). With no saved standings yet it computes them as before.

create table public.season_standings_snapshot (
  season text not null,
  team_id bigint not null references public.teams (id) on delete cascade,
  points integer not null,
  rounds_won integer not null,
  last_round_points integer not null,
  rank integer not null,
  primary key (season, team_id)
);

create index season_standings_snapshot_rank_idx on public.season_standings_snapshot (season, rank, team_id);
create index season_standings_snapshot_team_idx on public.season_standings_snapshot (team_id);

-- Read only through season_standings(); written only by refresh_season_standings().
alter table public.season_standings_snapshot enable row level security;
grant all on public.season_standings_snapshot to service_role;

-- Saves the general standings of the current season. Called by the points recompute
-- (the FIS import with the secret key, or an admin from the panel).
create function public.refresh_season_standings()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_count integer;
begin
  if coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'role', '') <> 'service_role'
     and not coalesce(public.is_admin(), false) then
    raise exception 'not_allowed';
  end if;
  delete from public.season_standings_snapshot where season = v_season;
  insert into public.season_standings_snapshot (season, team_id, points, rounds_won, last_round_points, rank)
  select v_season, r.team_id, r.points, r.rounds_won, r.last_round_points, r.rank
  from public.rank_teams(public.played_round_ids(v_season)) r;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.refresh_season_standings() from public, anon;
grant execute on function public.refresh_season_standings() to authenticated, service_role;

create or replace function public.season_standings()
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
begin
  if exists (select 1 from public.season_standings_snapshot s where s.season = v_season) then
    return query
      select s.team_id, t.name, s.points, s.rounds_won, s.last_round_points, s.rank
      from public.season_standings_snapshot s
      join public.teams t on t.id = s.team_id
      where s.season = v_season;
  else
    return query select * from public.rank_teams(public.played_round_ids(v_season));
  end if;
end;
$$;

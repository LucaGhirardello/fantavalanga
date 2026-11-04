-- Standings and private leagues (SPEC 3.7, 3.8, phase 7).
--
-- Team points per round are in team_rounds, readable only by their owner, so
-- standings are served by security-definer functions that return team names and
-- totals only (never lineups). Leagues are created and changed only through the
-- functions below, which enforce the rules; invite codes stay private to members.
--
-- Tie-break (SPEC 3.8): more rounds won, then more points in the last round
-- played, then the team created first. "Rounds won" counts the rounds where the
-- team had the most points among the teams in that standing (ties: all of them).
-- Month of a round: the month of its Sunday (end_date), decided by Luca on 04/11/2026.

-- ---------------------------------------------------------------------------
-- Rounds
-- ---------------------------------------------------------------------------

-- Rounds with at least one completed race (the ones that give points).
create function public.played_round_ids(p_season text)
returns bigint[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(r.id order by r.number), '{}')
  from public.rounds r
  where r.season = p_season
    and exists (select 1 from public.races x where x.round_id = r.id and x.status = 'completed');
$$;

-- The round a new league starts from by default: the one in progress, otherwise
-- the next one still open, otherwise (season over) the last one.
create function public.current_round_number(p_season text)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (public.round_in_progress(p_season)).number,
    (public.open_round(p_season)).number,
    (select max(number) from public.rounds where season = p_season)
  );
$$;

-- ---------------------------------------------------------------------------
-- Standings
-- ---------------------------------------------------------------------------

-- Ranks teams on the given rounds. Without p_team_ids: every team that has points
-- in those rounds. With p_team_ids (a league): exactly those teams, 0 if no points yet.
create function public.rank_teams(p_round_ids bigint[], p_team_ids bigint[] default null)
returns table (
  team_id bigint,
  team_name text,
  points integer,
  rounds_won integer,
  last_round_points integer,
  rank integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with tr as (
    select t.team_id, t.round_id, t.points
    from public.team_rounds t
    where t.round_id = any(p_round_ids)
      and (p_team_ids is null or t.team_id = any(p_team_ids))
  ),
  teams_in as (
    select t.id, t.name, t.created_at
    from public.teams t
    where (p_team_ids is not null and t.id = any(p_team_ids))
       or (p_team_ids is null and t.id in (select tr.team_id from tr))
  ),
  best as (
    select tr.round_id, max(tr.points) as top from tr group by tr.round_id
  ),
  last_round as (
    select r.id from public.rounds r
    where r.id in (select tr.round_id from tr)
    order by r.number desc
    limit 1
  ),
  totals as (
    select
      ti.id,
      coalesce(sum(tr.points), 0)::integer as points,
      (count(*) filter (where tr.points = b.top))::integer as rounds_won,
      coalesce(sum(tr.points) filter (where tr.round_id = (select id from last_round)), 0)::integer as last_round_points
    from teams_in ti
    left join tr on tr.team_id = ti.id
    left join best b on b.round_id = tr.round_id
    group by ti.id
  )
  select
    ti.id,
    ti.name,
    t.points,
    t.rounds_won,
    t.last_round_points,
    (rank() over (order by t.points desc, t.rounds_won desc, t.last_round_points desc, ti.created_at, ti.id))::integer
  from totals t
  join teams_in ti on ti.id = t.id
  order by 6;
$$;

-- General standings of the current season: all the points made.
create function public.season_standings()
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.rank_teams(public.played_round_ids(public.current_season()));
$$;

-- Standings of one round ("Re della giornata"); default: the last round played.
create function public.round_standings(p_round_number smallint default null)
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.rank_teams(array(
    select r.id from public.rounds r
    where r.id = any(public.played_round_ids(public.current_season()))
      and r.number = coalesce(
        p_round_number,
        (select max(x.number) from public.rounds x where x.id = any(public.played_round_ids(public.current_season())))
      )
  ));
$$;

-- Standings of one month ("Re del mese"), e.g. '2026-12': the rounds whose Sunday
-- falls in that month; default: the month of the last round played.
create function public.month_standings(p_month text default null)
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  with played as (
    select r.* from public.rounds r where r.id = any(public.played_round_ids(public.current_season()))
  ),
  month as (
    select coalesce(p_month, (select to_char(max(end_date), 'YYYY-MM') from played)) as m
  )
  select * from public.rank_teams(array(
    select p.id from played p where to_char(p.end_date, 'YYYY-MM') = (select m from month)
  ));
$$;

-- World Championships special: only the rounds made of World Championship races.
create function public.worlds_standings()
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.rank_teams(array(
    select r.id from public.rounds r
    where r.id = any(public.played_round_ids(public.current_season()))
      and not exists (
        select 1 from public.races x
        where x.round_id = r.id and x.status <> 'cancelled' and not x.is_world_champs
      )
  ));
$$;

-- ---------------------------------------------------------------------------
-- Leagues
-- ---------------------------------------------------------------------------

-- The signed-in user's team in the current season (null if none).
create function public.my_team_id()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.teams
  where user_id = (select auth.uid()) and season = public.current_season();
$$;

-- What the app shows for a league; the invite code only to members.
create function public.league_json(p_league_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', l.id,
    'name', l.name,
    'invite_code', l.invite_code,
    'closed', l.closed,
    'is_owner', l.owner_team_id = public.my_team_id(),
    'start_round_number', r.number,
    'members', (select count(*) from public.league_members m where m.league_id = l.id)
  )
  from public.leagues l
  join public.rounds r on r.id = l.start_round_id
  where l.id = p_league_id;
$$;

-- Teams of a league must be members; most callers also need the caller's team.
create function public.require_team()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_team bigint;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  v_team := public.my_team_id();
  if v_team is null then
    raise exception 'no_team';
  end if;
  return v_team;
end;
$$;

create function public.require_league_owner(p_league_id bigint)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.leagues where id = p_league_id and owner_team_id = public.require_team()
  ) then
    raise exception 'not_league_owner';
  end if;
end;
$$;

-- Round id of a round number in the current season, or an error.
create function public.season_round_id(p_number smallint)
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  select id into v_id from public.rounds where season = public.current_season() and number = p_number;
  if v_id is null then
    raise exception 'invalid_round';
  end if;
  return v_id;
end;
$$;

-- Up to 10 leagues per team (SPEC 3.8).
create function public.check_league_limit(p_team_id bigint)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.league_members where team_id = p_team_id) >= 10 then
    raise exception 'too_many_leagues';
  end if;
end;
$$;

-- Creates a league owned by the caller's team; it joins it at once.
-- Default start: the current round (SPEC 3.7).
create function public.create_league(p_name text, p_start_round smallint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team bigint := public.require_team();
  v_round bigint;
  v_code text;
  v_league bigint;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O, 1/I
begin
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then
    raise exception 'invalid_name';
  end if;
  perform public.check_league_limit(v_team);
  v_round := public.season_round_id(coalesce(p_start_round, public.current_round_number(public.current_season())));
  loop
    v_code := (
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      from generate_series(1, 6)
    );
    exit when not exists (select 1 from public.leagues where invite_code = v_code);
  end loop;
  insert into public.leagues (name, invite_code, owner_team_id, start_round_id)
  values (trim(p_name), v_code, v_team, v_round)
  returning id into v_league;
  insert into public.league_members (league_id, team_id) values (v_league, v_team);
  return public.league_json(v_league);
end;
$$;

-- Joins a league with its invite code, at any moment of the season.
create function public.join_league(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team bigint := public.require_team();
  v_league public.leagues;
begin
  select * into v_league from public.leagues
  where invite_code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if v_league.id is null then
    raise exception 'league_not_found';
  end if;
  if exists (select 1 from public.league_members where league_id = v_league.id and team_id = v_team) then
    return public.league_json(v_league.id);
  end if;
  if v_league.closed then
    raise exception 'league_closed';
  end if;
  perform public.check_league_limit(v_team);
  insert into public.league_members (league_id, team_id) values (v_league.id, v_team);
  return public.league_json(v_league.id);
end;
$$;

-- Leaves a league (the owner cannot: they can close it instead).
create function public.leave_league(p_league_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_team bigint := public.require_team();
begin
  if exists (select 1 from public.leagues where id = p_league_id and owner_team_id = v_team) then
    raise exception 'owner_cannot_leave';
  end if;
  delete from public.league_members where league_id = p_league_id and team_id = v_team;
end;
$$;

-- Owner only: rename, choose the start round, close or reopen. Null keeps the value.
create function public.update_league(
  p_league_id bigint,
  p_name text default null,
  p_start_round smallint default null,
  p_closed boolean default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_league_owner(p_league_id);
  if p_name is not null and char_length(trim(p_name)) not between 2 and 40 then
    raise exception 'invalid_name';
  end if;
  update public.leagues set
    name = coalesce(trim(p_name), name),
    start_round_id = case when p_start_round is null then start_round_id else public.season_round_id(p_start_round) end,
    closed = coalesce(p_closed, closed)
  where id = p_league_id;
  return public.league_json(p_league_id);
end;
$$;

-- Owner only: removes a team from the league (not the owner's own team).
create function public.remove_league_member(p_league_id bigint, p_team_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_league_owner(p_league_id);
  if p_team_id = public.my_team_id() then
    raise exception 'owner_cannot_leave';
  end if;
  delete from public.league_members where league_id = p_league_id and team_id = p_team_id;
end;
$$;

-- Standings of a league: its teams, points from its start round on. Members only.
create function public.league_standings(p_league_id bigint)
returns table (team_id bigint, team_name text, points integer, rounds_won integer, last_round_points integer, rank integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_start smallint;
begin
  if not (public.is_league_member(p_league_id) or public.is_admin()) then
    raise exception 'not_league_member';
  end if;
  select r.number into v_start
  from public.leagues l join public.rounds r on r.id = l.start_round_id
  where l.id = p_league_id;
  return query
    select * from public.rank_teams(
      array(
        select r.id from public.rounds r
        where r.id = any(public.played_round_ids(public.current_season())) and r.number >= v_start
      ),
      array(select m.team_id from public.league_members m where m.league_id = p_league_id)
    );
end;
$$;

-- The caller's leagues, with their position in each.
create function public.my_leagues()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(
    public.league_json(m.league_id) || jsonb_build_object(
      'my_rank', (select s.rank from public.league_standings(m.league_id) s where s.team_id = m.team_id)
    )
    order by l.created_at
  ), '[]')
  from public.league_members m
  join public.leagues l on l.id = m.league_id
  where m.team_id = public.my_team_id();
$$;

-- ---------------------------------------------------------------------------
-- Grants: standings are public (SPEC 4), leagues need a signed-in team.
-- ---------------------------------------------------------------------------

revoke execute on function
  public.played_round_ids(text),
  public.current_round_number(text),
  public.rank_teams(bigint[], bigint[]),
  public.season_standings(),
  public.round_standings(smallint),
  public.month_standings(text),
  public.worlds_standings(),
  public.my_team_id(),
  public.league_json(bigint),
  public.require_team(),
  public.require_league_owner(bigint),
  public.season_round_id(smallint),
  public.check_league_limit(bigint),
  public.create_league(text, smallint),
  public.join_league(text),
  public.leave_league(bigint),
  public.update_league(bigint, text, smallint, boolean),
  public.remove_league_member(bigint, bigint),
  public.my_leagues(),
  public.league_standings(bigint)
from public, anon, authenticated;

grant execute on function
  public.season_standings(),
  public.round_standings(smallint),
  public.month_standings(text),
  public.worlds_standings()
to anon, authenticated;

grant execute on function
  public.create_league(text, smallint),
  public.join_league(text),
  public.leave_league(bigint),
  public.update_league(bigint, text, smallint, boolean),
  public.remove_league_member(bigint, bigint),
  public.my_leagues(),
  public.league_standings(bigint)
to authenticated;

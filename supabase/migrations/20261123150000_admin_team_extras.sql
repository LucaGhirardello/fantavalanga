-- Admin tools (Luca, 23/11/2026), from the Pannello admin:
--   * extra snowflakes: some teams get a higher budget for the whole season
--     (100 + extra_budget), from their next change of the team on;
--   * bonus points (also negative, with a reason) given straight to a team: they count
--     in the round they are given in (the last one played, or the open one before the
--     first), so in the general, month and league standings, not in the single races.
-- Only admins change them, through the functions below; a team's owner sees its own
-- bonuses on "I miei punti".

alter table public.teams
  add column extra_budget smallint not null default 0 check (extra_budget between 0 and 100);

create table public.team_bonuses (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  round_id bigint not null references public.rounds (id),
  points integer not null check (points <> 0 and points between -1000 and 1000),
  reason text not null check (char_length(reason) between 2 and 120),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users (id) on delete set null
);
create index team_bonuses_team_idx on public.team_bonuses (team_id);
create index team_bonuses_round_idx on public.team_bonuses (round_id);

alter table public.team_bonuses enable row level security;
grant select on public.team_bonuses to authenticated;
grant all on public.team_bonuses to service_role;
create policy "Owners and admins read team bonuses"
  on public.team_bonuses for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.teams t where t.id = team_id and t.user_id = (select auth.uid()))
  );

-- Gives a bonus to a team (admins only). Returns the new bonus id.
create function public.admin_add_team_bonus(p_team_id bigint, p_points integer, p_reason text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_round bigint;
  v_id bigint;
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not_allowed';
  end if;
  if not exists (select 1 from public.teams where id = p_team_id) then
    raise exception 'no_team';
  end if;
  -- The last round played, or the open one before the first.
  select r.id into v_round from public.rounds r
  where r.id = any(public.played_round_ids(v_season))
  order by r.number desc limit 1;
  if v_round is null then
    v_round := (public.open_round(v_season)).id;
  end if;
  if v_round is null then
    raise exception 'no_round';
  end if;
  insert into public.team_bonuses (team_id, round_id, points, reason)
  values (p_team_id, v_round, p_points, trim(p_reason))
  returning id into v_id;
  perform public.refresh_season_standings();
  return v_id;
end;
$$;

-- Removes a bonus given by mistake (admins only).
create function public.admin_delete_team_bonus(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not_allowed';
  end if;
  delete from public.team_bonuses where id = p_id;
  perform public.refresh_season_standings();
end;
$$;

-- Sets a team's extra snowflakes (admins only), 0 to 100.
create function public.admin_set_extra_budget(p_team_id bigint, p_extra integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'not_allowed';
  end if;
  if p_extra not between 0 and 100 then
    raise exception 'invalid_extra';
  end if;
  update public.teams set extra_budget = p_extra where id = p_team_id;
  if not found then
    raise exception 'no_team';
  end if;
end;
$$;

revoke all on function public.admin_add_team_bonus(bigint, integer, text) from public, anon;
revoke all on function public.admin_delete_team_bonus(bigint) from public, anon;
revoke all on function public.admin_set_extra_budget(bigint, integer) from public, anon;
grant execute on function public.admin_add_team_bonus(bigint, integer, text) to authenticated;
grant execute on function public.admin_delete_team_bonus(bigint) to authenticated;
grant execute on function public.admin_set_extra_budget(bigint, integer) to authenticated;

-- Standings: the bonuses count in their round.
create or replace function public.rank_teams(p_round_ids bigint[], p_team_ids bigint[] default null)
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
  -- Points of each team in each round: the races plus the admin's bonuses (23/11/2026).
  with tr as (
    select x.team_id, x.round_id, sum(x.points)::integer as points
    from (
      select t.team_id, t.round_id, t.points
      from public.team_rounds t
      where t.round_id = any(p_round_ids)
        and (p_team_ids is null or t.team_id = any(p_team_ids))
      union all
      select b.team_id, b.round_id, b.points
      from public.team_bonuses b
      where b.round_id = any(p_round_ids)
        and (p_team_ids is null or b.team_id = any(p_team_ids))
    ) x
    group by x.team_id, x.round_id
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

-- Saving the team: the budget is 100 plus the team's extra snowflakes.
create or replace function public.save_lineup(
  p_athlete_ids bigint[],
  p_captain_id bigint,
  p_vice_id bigint,
  p_use_joker boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_season text := public.current_season();
  v_team public.teams;
  v_round public.rounds;
  v_progress public.rounds;
  v_first smallint;
  v_ids bigint[];
  v_count int;
  v_men int;
  v_women int;
  v_budget int;
  v_is_first boolean;
  v_used smallint := 0;
  v_free smallint;
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_team from public.teams
  where user_id = (select auth.uid()) and season = v_season
  for update;
  if v_team.id is null then
    raise exception 'no_team';
  end if;

  v_round := public.open_round(v_season);
  if v_round.id is null then
    raise exception 'season_over';
  end if;

  -- Teams that already played cannot change anything while a round is running.
  select number into v_first from public.rounds where id = v_team.first_round_id;
  v_progress := public.round_in_progress(v_season);
  if v_first is not null and v_first < v_round.number and v_progress.id is not null then
    raise exception 'market_closed';
  end if;

  -- 6 different active athletes, 3 men and 3 women, within 100 credits plus the
  -- team's extra ones (given by the admin, 23/11/2026).
  select array_agg(distinct x) into v_ids from unnest(p_athlete_ids) x;
  if coalesce(array_length(v_ids, 1), 0) <> 6 then
    raise exception 'six_athletes';
  end if;

  select count(*), count(*) filter (where gender = 'M'), count(*) filter (where gender = 'F')
  into v_count, v_men, v_women
  from public.athletes where id = any (v_ids) and active;
  if v_count <> 6 then
    raise exception 'invalid_athlete';
  end if;
  if v_men <> 3 or v_women <> 3 then
    raise exception 'three_and_three';
  end if;

  -- Athletes already owned keep their purchase price (SPEC 3.2).
  select coalesce(sum(coalesce(l.purchase_price, a.price)), 0) into v_budget
  from public.athletes a
  left join public.lineup_at(v_team.id, v_round.number) l on l.athlete_id = a.id
  where a.id = any (v_ids);
  if v_budget > 100 + v_team.extra_budget then
    raise exception 'over_budget';
  end if;

  if p_captain_id is null or not (p_captain_id = any (v_ids)) then
    raise exception 'no_captain';
  end if;

  -- The first saved lineup decides the team's first round (SPEC 3.7).
  if v_first is null then
    update public.teams set first_round_id = v_round.id where id = v_team.id;
    v_first := v_round.number;
  end if;
  v_is_first := v_round.number = v_first;

  -- Transfers = athletes not in last round's lineup: at most the free ones.
  if not v_is_first then
    select count(*) into v_used from unnest(v_ids) x
    where x not in (select athlete_id from public.lineup_at(v_team.id, (v_round.number - 1)::smallint));
    v_free := public.team_free_transfers(v_team.id, v_round.number);
    if v_used > v_free then
      raise exception 'no_free_transfers';
    end if;
  end if;

  -- Athletes leaving: drop rows bought for this same round, close the others.
  delete from public.team_members tm
  using public.lineup_at(v_team.id, v_round.number) l
  where tm.id = l.id and not (tm.athlete_id = any (v_ids)) and tm.from_round = v_round.id;

  update public.team_members tm set to_round = v_round.id
  from public.lineup_at(v_team.id, v_round.number) l
  where tm.id = l.id and not (tm.athlete_id = any (v_ids));

  -- Athletes joining: undo a removal made in this same window, or buy.
  update public.team_members tm set to_round = null
  where tm.team_id = v_team.id and tm.to_round = v_round.id and tm.athlete_id = any (v_ids)
    and not exists (select 1 from public.lineup_at(v_team.id, v_round.number) l where l.athlete_id = tm.athlete_id);

  insert into public.team_members (team_id, athlete_id, purchase_price, from_round)
  select v_team.id, a.id, a.price, v_round.id
  from public.athletes a
  where a.id = any (v_ids)
    and not exists (select 1 from public.lineup_at(v_team.id, v_round.number) l where l.athlete_id = a.id);

  insert into public.team_rounds (team_id, round_id, captain_id, vice_id, transfers_used, penalty, joker_used)
  values (v_team.id, v_round.id, p_captain_id, null, v_used, 0, false)
  on conflict (team_id, round_id) do update set
    captain_id = excluded.captain_id,
    vice_id = null,
    transfers_used = excluded.transfers_used,
    penalty = 0,
    joker_used = false;

  return public.my_team_state();
end;
$$;
